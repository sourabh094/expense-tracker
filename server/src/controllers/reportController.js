import { Transaction } from '../models/Transaction.js';
import { computeRangeSummary } from '../utils/balance.js';
import { fromCents, roundMoney, toCents } from '../utils/money.js';
import {
  TIMEZONE,
  getISTDateString,
  getISTDayBounds,
  getISTMonthBounds,
  getISTMonthString,
  getISTTimeString,
  getISTWeekBounds,
  getShortDayLabel,
  isValidDateString,
  isValidMonthString,
} from '../utils/timezone.js';

function mapTx(tx) {
  const dt = new Date(tx.transactionDate);
  return {
    _id: tx._id,
    id: tx._id,
    type: tx.type,
    amount: roundMoney(tx.amount),
    reason: tx.reason,
    category: tx.category,
    transactionDate: dt.toISOString(),
    date: getISTDateString(dt),
    time: getISTTimeString(dt),
  };
}

export async function getDailyReport(req, res, next) {
  try {
    const dateStr = req.query.date || getISTDateString(new Date());
    if (!isValidDateString(dateStr)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date parameter. Expected YYYY-MM-DD.',
      });
    }

    const bounds = getISTDayBounds(dateStr);
    const [summary, transactions, categoryAgg] = await Promise.all([
      computeRangeSummary(req.user._id, req.user.initialBalance, bounds.start, bounds.end),
      Transaction.find({
        userId: req.user._id,
        transactionDate: { $gte: bounds.start, $lte: bounds.end },
      })
        .sort({ transactionDate: 1, createdAt: 1 })
        .lean(),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            type: 'expense',
            transactionDate: { $gte: bounds.start, $lte: bounds.end },
          },
        },
        {
          $group: {
            _id: '$category',
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { total: -1 } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      timezone: TIMEZONE,
      date: dateStr,
      summary,
      categoryBreakdown: categoryAgg.map((row) => ({
        category: row._id,
        total: roundMoney(row.total),
        count: row.count,
        percentage:
          summary.totalExpense > 0
            ? roundMoney((row.total / summary.totalExpense) * 100)
            : 0,
      })),
      transactions: transactions.map(mapTx),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getWeeklyReport(req, res, next) {
  try {
    const dateStr = req.query.date || getISTDateString(new Date());
    if (!isValidDateString(dateStr)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date parameter. Expected YYYY-MM-DD.',
      });
    }

    const week = getISTWeekBounds(dateStr);
    const [summary, dailyAgg, categoryAgg] = await Promise.all([
      computeRangeSummary(req.user._id, req.user.initialBalance, week.start, week.end),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            transactionDate: { $gte: week.start, $lte: week.end },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$transactionDate',
                timezone: TIMEZONE,
              },
            },
            income: {
              $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] },
            },
            expense: {
              $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            type: 'expense',
            transactionDate: { $gte: week.start, $lte: week.end },
          },
        },
        {
          $group: {
            _id: '$category',
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { total: -1 } },
      ]),
    ]);

    const dailyMap = new Map(dailyAgg.map((row) => [row._id, row]));
    let runningCents = toCents(summary.openingBalance);

    const dailyBreakdown = week.dates.map((dStr) => {
      const row = dailyMap.get(dStr);
      const incomeCents = toCents(row?.income || 0);
      const expenseCents = toCents(row?.expense || 0);
      const opening = fromCents(runningCents);
      runningCents += incomeCents - expenseCents;
      const closing = fromCents(runningCents);

      return {
        date: dStr,
        day: getShortDayLabel(dStr),
        label: `${getShortDayLabel(dStr)} ${Number(dStr.slice(8, 10))}`,
        openingBalance: opening,
        income: fromCents(incomeCents),
        expense: fromCents(expenseCents),
        netChange: fromCents(incomeCents - expenseCents),
        closingBalance: closing,
        count: row?.count || 0,
      };
    });

    return res.status(200).json({
      success: true,
      timezone: TIMEZONE,
      startDate: week.startDate,
      endDate: week.endDate,
      summary,
      dailyBreakdown,
      categoryBreakdown: categoryAgg.map((row) => ({
        category: row._id,
        total: roundMoney(row.total),
        count: row.count,
        percentage:
          summary.totalExpense > 0
            ? roundMoney((row.total / summary.totalExpense) * 100)
            : 0,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMonthlyReport(req, res, next) {
  try {
    let monthStr = req.query.month;
    if (!monthStr && req.query.year && req.query.m) {
      monthStr = `${req.query.year}-${String(req.query.m).padStart(2, '0')}`;
    }
    if (!monthStr) {
      monthStr = getISTMonthString(new Date());
    }

    if (!isValidMonthString(monthStr)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid month parameter. Expected YYYY-MM.',
      });
    }

    const monthBounds = getISTMonthBounds(monthStr);

    const [summary, dailyAgg, expenseCategoryAgg, incomeCategoryAgg] = await Promise.all([
      computeRangeSummary(
        req.user._id,
        req.user.initialBalance,
        monthBounds.start,
        monthBounds.end
      ),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            transactionDate: { $gte: monthBounds.start, $lte: monthBounds.end },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$transactionDate',
                timezone: TIMEZONE,
              },
            },
            income: {
              $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] },
            },
            expense: {
              $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            type: 'expense',
            transactionDate: { $gte: monthBounds.start, $lte: monthBounds.end },
          },
        },
        {
          $group: {
            _id: '$category',
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { total: -1 } },
      ]),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            type: 'income',
            transactionDate: { $gte: monthBounds.start, $lte: monthBounds.end },
          },
        },
        {
          $group: {
            _id: '$category',
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { total: -1 } },
      ]),
    ]);

    const dailyMap = new Map(dailyAgg.map((row) => [row._id, row]));
    let runningCents = toCents(summary.openingBalance);

    const dailyBreakdown = monthBounds.dates.map((dStr) => {
      const row = dailyMap.get(dStr);
      const incomeCents = toCents(row?.income || 0);
      const expenseCents = toCents(row?.expense || 0);
      const opening = fromCents(runningCents);
      runningCents += incomeCents - expenseCents;
      const closing = fromCents(runningCents);

      return {
        date: dStr,
        day: Number(dStr.slice(8, 10)),
        label: String(Number(dStr.slice(8, 10))),
        openingBalance: opening,
        income: fromCents(incomeCents),
        expense: fromCents(expenseCents),
        netChange: fromCents(incomeCents - expenseCents),
        closingBalance: closing,
        count: row?.count || 0,
      };
    });

    return res.status(200).json({
      success: true,
      timezone: TIMEZONE,
      month: monthBounds.month,
      startDate: monthBounds.startDate,
      endDate: monthBounds.endDate,
      daysInMonth: monthBounds.daysInMonth,
      summary,
      dailyBreakdown,
      categoryBreakdown: expenseCategoryAgg.map((row) => ({
        category: row._id,
        total: roundMoney(row.total),
        count: row.count,
        percentage:
          summary.totalExpense > 0
            ? roundMoney((row.total / summary.totalExpense) * 100)
            : 0,
      })),
      incomeCategoryBreakdown: incomeCategoryAgg.map((row) => ({
        category: row._id,
        total: roundMoney(row.total),
        count: row.count,
        percentage:
          summary.totalIncome > 0
            ? roundMoney((row.total / summary.totalIncome) * 100)
            : 0,
      })),
    });
  } catch (err) {
    return next(err);
  }
}
