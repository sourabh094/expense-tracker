import { Transaction } from '../models/Transaction.js';
import {
  computeOverallSummary,
  computeRangeSummary,
  validateBalanceChange,
} from '../utils/balance.js';
import { roundMoney } from '../utils/money.js';
import {
  getISTDateString,
  getISTDayBounds,
  getISTTimeString,
  isValidDateString,
  isValidTimeString,
  parseISTDateTime,
} from '../utils/timezone.js';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../utils/categories.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeTransaction(tx) {
  const dateObj = new Date(tx.transactionDate);
  return {
    _id: tx._id,
    id: tx._id,
    userId: tx.userId,
    type: tx.type,
    amount: roundMoney(tx.amount),
    reason: tx.reason,
    category: tx.category,
    transactionDate: dateObj.toISOString(),
    date: getISTDateString(dateObj),
    time: getISTTimeString(dateObj),
    createdAt: tx.createdAt,
    updatedAt: tx.updatedAt,
  };
}

function parseTransactionPayload(body) {
  const { type, amount, reason, category, date, time, transactionDate } = body;

  if (!['income', 'expense'].includes(type)) {
    return { error: 'Transaction type must be either "income" or "expense".' };
  }

  const parsedAmount = Number(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return { error: 'Amount must be greater than zero.' };
  }
  if (parsedAmount > 1e12) {
    return { error: 'Amount exceeds the maximum allowed limit.' };
  }

  if (!reason || typeof reason !== 'string' || reason.trim().length === 0) {
    return { error: 'Reason / description is required.' };
  }
  if (reason.trim().length > 200) {
    return { error: 'Reason cannot exceed 200 characters.' };
  }

  const cleanCategory =
    category && typeof category === 'string' && category.trim().length > 0
      ? category.trim().slice(0, 50)
      : type === 'income'
        ? 'Other Income'
        : 'Other Expense';

  let finalDate;
  try {
    if (date) {
      if (!isValidDateString(date)) {
        return { error: 'Invalid date format. Expected YYYY-MM-DD.' };
      }
      const normalizedTime = time ? String(time).slice(0, 5) : '00:00';
      if (!isValidTimeString(normalizedTime)) {
        return { error: 'Invalid time format. Expected HH:mm (24-hour).' };
      }
      finalDate = parseISTDateTime(date, normalizedTime);
    } else if (transactionDate) {
      const dt = new Date(transactionDate);
      if (Number.isNaN(dt.getTime())) {
        return { error: 'Invalid transactionDate value.' };
      }
      finalDate = dt;
    } else {
      finalDate = new Date();
    }
  } catch (err) {
    return { error: err.message };
  }

  return {
    data: {
      type,
      amount: roundMoney(parsedAmount),
      reason: reason.trim(),
      category: cleanCategory,
      transactionDate: finalDate,
    },
  };
}

export async function getCategories(req, res, next) {
  try {
    const customCategories = await Transaction.distinct('category', {
      userId: req.user._id,
    });
    const all = Array.from(
      new Set([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES, ...customCategories])
    );
    return res.status(200).json({
      success: true,
      categories: {
        income: INCOME_CATEGORIES,
        expense: EXPENSE_CATEGORIES,
        all,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createTransaction(req, res, next) {
  try {
    const { data, error } = parseTransactionPayload(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const validation = await validateBalanceChange(
      req.user._id,
      req.user.initialBalance,
      req.user.currency,
      { mode: 'add', transaction: data }
    );

    if (!validation.valid) {
      return res.status(validation.status || 400).json({
        success: false,
        message: validation.message,
      });
    }

    const transaction = await Transaction.create({
      userId: req.user._id,
      ...data,
    });

    const summary = await computeOverallSummary(req.user._id, req.user.initialBalance);

    return res.status(201).json({
      success: true,
      message:
        data.type === 'income'
          ? 'Money added successfully.'
          : 'Expense recorded successfully.',
      transaction: serializeTransaction(transaction),
      balanceSummary: summary,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getTransactions(req, res, next) {
  try {
    const {
      date,
      startDate,
      endDate,
      type,
      category,
      search,
      sort = 'newest',
      page = '1',
      limit = '20',
    } = req.query;

    const filter = { userId: req.user._id };
    let daySummary = null;

    if (date) {
      if (!isValidDateString(date)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid date parameter. Expected YYYY-MM-DD.',
        });
      }
      const bounds = getISTDayBounds(date);
      filter.transactionDate = { $gte: bounds.start, $lte: bounds.end };
      daySummary = {
        date,
        ...(await computeRangeSummary(
          req.user._id,
          req.user.initialBalance,
          bounds.start,
          bounds.end
        )),
      };
    } else if (startDate || endDate) {
      const range = {};
      if (startDate) {
        if (!isValidDateString(startDate)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid startDate parameter. Expected YYYY-MM-DD.',
          });
        }
        range.$gte = getISTDayBounds(startDate).start;
      }
      if (endDate) {
        if (!isValidDateString(endDate)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid endDate parameter. Expected YYYY-MM-DD.',
          });
        }
        range.$lte = getISTDayBounds(endDate).end;
      }
      if (range.$gte && range.$lte && range.$gte > range.$lte) {
        return res.status(400).json({
          success: false,
          message: 'Start date cannot be after end date.',
        });
      }
      filter.transactionDate = range;
    }

    if (type && ['income', 'expense'].includes(type)) {
      filter.type = type;
    }

    if (category && typeof category === 'string' && category !== 'all') {
      filter.category = category.trim();
    }

    if (search && typeof search === 'string' && search.trim().length > 0) {
      const escaped = escapeRegex(search.trim());
      filter.reason = { $regex: escaped, $options: 'i' };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 20));
    const sortOrder = sort === 'oldest' ? 1 : -1;

    const [totalCount, items] = await Promise.all([
      Transaction.countDocuments(filter),
      Transaction.find(filter)
        .sort({ transactionDate: sortOrder, createdAt: sortOrder })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
    ]);

    const totalPages = Math.max(1, Math.ceil(totalCount / limitNum));

    return res.status(200).json({
      success: true,
      transactions: items.map(serializeTransaction),
      pagination: {
        total: totalCount,
        page: pageNum,
        limit: limitNum,
        totalPages,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
      ...(daySummary ? { daySummary } : {}),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getTransactionById(req, res, next) {
  try {
    const transaction = await Transaction.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).lean();

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found.',
      });
    }

    return res.status(200).json({
      success: true,
      transaction: serializeTransaction(transaction),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateTransaction(req, res, next) {
  try {
    const existing = await Transaction.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found.',
      });
    }

    const mergedBody = {
      type: req.body.type ?? existing.type,
      amount: req.body.amount ?? existing.amount,
      reason: req.body.reason ?? existing.reason,
      category: req.body.category ?? existing.category,
      date: req.body.date ?? (req.body.transactionDate ? undefined : getISTDateString(existing.transactionDate)),
      time: req.body.time ?? (req.body.transactionDate ? undefined : getISTTimeString(existing.transactionDate)),
      transactionDate: req.body.transactionDate,
    };

    const { data, error } = parseTransactionPayload(mergedBody);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const validation = await validateBalanceChange(
      req.user._id,
      req.user.initialBalance,
      req.user.currency,
      {
        mode: 'update',
        transactionId: existing._id,
        transaction: data,
      }
    );

    if (!validation.valid) {
      return res.status(validation.status || 400).json({
        success: false,
        message: validation.message,
      });
    }

    existing.type = data.type;
    existing.amount = data.amount;
    existing.reason = data.reason;
    existing.category = data.category;
    existing.transactionDate = data.transactionDate;
    await existing.save();

    const summary = await computeOverallSummary(req.user._id, req.user.initialBalance);

    return res.status(200).json({
      success: true,
      message: 'Transaction updated successfully.',
      transaction: serializeTransaction(existing),
      balanceSummary: summary,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteTransaction(req, res, next) {
  try {
    const existing = await Transaction.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found.',
      });
    }

    const validation = await validateBalanceChange(
      req.user._id,
      req.user.initialBalance,
      req.user.currency,
      {
        mode: 'delete',
        transactionId: existing._id,
      }
    );

    if (!validation.valid) {
      return res.status(validation.status || 400).json({
        success: false,
        message: validation.message,
      });
    }

    await existing.deleteOne();
    const summary = await computeOverallSummary(req.user._id, req.user.initialBalance);

    return res.status(200).json({
      success: true,
      message: 'Transaction deleted successfully.',
      balanceSummary: summary,
    });
  } catch (err) {
    return next(err);
  }
}
