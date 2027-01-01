import { Transaction } from '../models/Transaction.js';
import { computeOverallSummary, computeRangeSummary } from '../utils/balance.js';
import { roundMoney } from '../utils/money.js';
import {
  TIMEZONE,
  addDays,
  getISTDateString,
  getISTDayBounds,
  getISTMonthBounds,
  getISTMonthString,
  getISTTimeString,
  getMonthLabel,
  getRecentMonthKeys,
} from '../utils/timezone.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const userId = req.user._id;
    const initialBalance = req.user.initialBalance;

    const todayStr = getISTDateString(new Date());
    const todayBounds = getISTDayBounds(todayStr);

    // Daily spending chart: last 14 days (including today) in Asia/Kolkata
    const dailyStartStr = addDays(todayStr, -13);
    const dailyStartBounds = getISTDayBounds(dailyStartStr);

    // Monthly income vs expense chart: last 6 months (including current month) in Asia/Kolkata
    const currentMonthStr = getISTMonthString(new Date());
    const monthKeys = getRecentMonthKeys(currentMonthStr, 6);
    const firstMonthBounds = getISTMonthBounds(monthKeys[0]);

    const [
      overall,
      todaySummary,
      recentDocs,
      dailyAgg,
      monthlyAgg,
      topCategoriesAgg,
    ] = await Promise.all([
      computeOverallSummary(userId, initialBalance),
      computeRangeSummary(userId, initialBalance, todayBounds.start, todayBounds.end),
      Transaction.find({ userId })
        .sort({ transactionDate: -1, createdAt: -1 })
        .limit(8)
        .lean(),
      Transaction.aggregate([
        {
          $match: {
            userId,
            transactionDate: { $gte: dailyStartBounds.start, $lte: todayBounds.end },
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
          },
        },
      ]),
      Transaction.aggregate([
        {
          $match: {
            userId,
            transactionDate: { $gte: firstMonthBounds.start, $lte: todayBounds.end },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m',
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
          },
        },
      ]),
      Transaction.aggregate([
        { $match: { userId, type: 'expense' } },
        {
          $group: {
            _id: '$category',
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { total: -1 } },
        { $limit: 6 },
      ]),
    ]);

    const dailyMap = new Map(dailyAgg.map((row) => [row._id, row]));
    const dailyChart = Array.from({ length: 14 }, (_, idx) => {
      const dateStr = addDays(dailyStartStr, idx);
      const row = dailyMap.get(dateStr);
      const [, m, d] = dateStr.split('-');
      return {
        date: dateStr,
        label: `${Number(d)}/${Number(m)}`,
        income: roundMoney(row?.income || 0),
        expense: roundMoney(row?.expense || 0),
      };
    });

    const monthlyMap = new Map(monthlyAgg.map((row) => [row._id, row]));
    const monthlyChart = monthKeys.map((monthKey) => {
      const row = monthlyMap.get(monthKey);
      return {
        month: monthKey,
        label: getMonthLabel(monthKey),
        income: roundMoney(row?.income || 0),
        expense: roundMoney(row?.expense || 0),
      };
    });

    const recentTransactions = recentDocs.map((tx) => {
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
        createdAt: tx.createdAt,
      };
    });

    return res.status(200).json({
      success: true,
      timezone: TIMEZONE,
      today: todayStr,
      balance: overall,
      todaySummary: {
        date: todayStr,
        ...todaySummary,
      },
      recentTransactions,
      charts: {
        incomeVsExpense: [
          { name: 'Income', value: overall.totalIncome },
          { name: 'Expenses', value: overall.totalExpense },
        ],
        daily: dailyChart,
        monthly: monthlyChart,
        topExpenseCategories: topCategoriesAgg.map((row) => ({
          category: row._id,
          total: roundMoney(row.total),
          count: row.count,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
}
