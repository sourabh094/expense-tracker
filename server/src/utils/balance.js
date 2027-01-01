import mongoose from 'mongoose';
import { Transaction } from '../models/Transaction.js';
import { fromCents, roundMoney, toCents, formatCurrency } from './money.js';
import { formatISTDisplayDate, getISTDateString } from './timezone.js';

function toObjectId(id) {
  return id instanceof mongoose.Types.ObjectId ? id : new mongoose.Types.ObjectId(id);
}

/**
 * Compute overall balance summary dynamically from initialBalance and all transactions.
 */
export async function computeOverallSummary(userId, initialBalance) {
  const uid = toObjectId(userId);
  const [result] = await Transaction.aggregate([
    { $match: { userId: uid } },
    {
      $group: {
        _id: null,
        totalIncome: {
          $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] },
        },
        totalExpense: {
          $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] },
        },
        transactionCount: { $sum: 1 },
      },
    },
  ]);

  const init = roundMoney(initialBalance);
  const totalIncome = roundMoney(result?.totalIncome || 0);
  const totalExpense = roundMoney(result?.totalExpense || 0);
  const currentBalance = fromCents(toCents(init) + toCents(totalIncome) - toCents(totalExpense));

  return {
    initialBalance: init,
    totalIncome,
    totalExpense,
    currentBalance,
    transactionCount: result?.transactionCount || 0,
  };
}

/**
 * Compute opening balance, income, expense, net change, and closing balance
 * for any [start, end] UTC Date window (corresponding to IST day/week/month bounds).
 */
export async function computeRangeSummary(userId, initialBalance, start, end) {
  const uid = toObjectId(userId);

  const [facet] = await Transaction.aggregate([
    {
      $match: {
        userId: uid,
        transactionDate: { $lte: end },
      },
    },
    {
      $facet: {
        before: [
          { $match: { transactionDate: { $lt: start } } },
          {
            $group: {
              _id: null,
              income: {
                $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] },
              },
              expense: {
                $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] },
              },
            },
          },
        ],
        within: [
          { $match: { transactionDate: { $gte: start, $lte: end } } },
          {
            $group: {
              _id: null,
              income: {
                $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] },
              },
              expense: {
                $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] },
              },
              count: { $sum: 1 },
            },
          },
        ],
      },
    },
  ]);

  const initCents = toCents(initialBalance);
  const beforeIncomeCents = toCents(facet?.before?.[0]?.income || 0);
  const beforeExpenseCents = toCents(facet?.before?.[0]?.expense || 0);
  const withinIncomeCents = toCents(facet?.within?.[0]?.income || 0);
  const withinExpenseCents = toCents(facet?.within?.[0]?.expense || 0);

  const openingCents = initCents + beforeIncomeCents - beforeExpenseCents;
  const netChangeCents = withinIncomeCents - withinExpenseCents;
  const closingCents = openingCents + netChangeCents;

  return {
    openingBalance: fromCents(openingCents),
    totalIncome: fromCents(withinIncomeCents),
    totalExpense: fromCents(withinExpenseCents),
    netChange: fromCents(netChangeCents),
    closingBalance: fromCents(closingCents),
    transactionCount: facet?.within?.[0]?.count || 0,
  };
}

/**
 * Validates that a proposed add/update/delete/initialBalance change will never cause
 * the user's running balance (or current balance) to drop below zero at any point in history.
 */
export async function validateBalanceChange(userId, initialBalance, currency = 'INR', change) {
  const uid = toObjectId(userId);
  const existing = await Transaction.find({ userId: uid })
    .select('_id type amount transactionDate createdAt reason')
    .sort({ transactionDate: 1, createdAt: 1 })
    .lean();

  let effectiveInitial = initialBalance;
  const simulated = existing.map((tx) => ({
    id: tx._id.toString(),
    type: tx.type,
    amountCents: toCents(tx.amount),
    transactionDate: new Date(tx.transactionDate),
    createdAt: new Date(tx.createdAt || 0),
    reason: tx.reason,
  }));

  if (change.mode === 'add') {
    simulated.push({
      id: '__new__',
      type: change.transaction.type,
      amountCents: toCents(change.transaction.amount),
      transactionDate: new Date(change.transaction.transactionDate),
      createdAt: new Date(Date.now() + 1000),
      reason: change.transaction.reason,
    });
  } else if (change.mode === 'update') {
    const idx = simulated.findIndex((tx) => tx.id === String(change.transactionId));
    if (idx === -1) {
      return { valid: false, status: 404, message: 'Transaction not found.' };
    }
    simulated[idx] = {
      ...simulated[idx],
      type: change.transaction.type,
      amountCents: toCents(change.transaction.amount),
      transactionDate: new Date(change.transaction.transactionDate),
      reason: change.transaction.reason,
    };
  } else if (change.mode === 'delete') {
    const idx = simulated.findIndex((tx) => tx.id === String(change.transactionId));
    if (idx === -1) {
      return { valid: false, status: 404, message: 'Transaction not found.' };
    }
    simulated.splice(idx, 1);
  } else if (change.mode === 'initialBalance') {
    effectiveInitial = change.newInitialBalance;
  }

  simulated.sort((a, b) => {
    const timeDiff = a.transactionDate.getTime() - b.transactionDate.getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });

  let runningCents = toCents(effectiveInitial);

  if (runningCents < 0) {
    return {
      valid: false,
      status: 400,
      message: 'Initial balance cannot be negative.',
    };
  }

  for (const tx of simulated) {
    const prevCents = runningCents;
    runningCents += tx.type === 'income' ? tx.amountCents : -tx.amountCents;

    if (runningCents < 0) {
      const dateLabel = formatISTDisplayDate(getISTDateString(tx.transactionDate));
      const available = formatCurrency(fromCents(prevCents), currency);
      const needed = formatCurrency(fromCents(tx.amountCents), currency);

      if (change.mode === 'add' && tx.id === '__new__') {
        return {
          valid: false,
          status: 400,
          message: `Insufficient balance on ${dateLabel}. Available balance is ${available}, but you tried to spend ${needed}.`,
        };
      }
      if (change.mode === 'add') {
        return {
          valid: false,
          status: 400,
          message: `Cannot add this expense because it would leave insufficient balance on ${dateLabel} (available: ${available}, expense: ${needed}).`,
        };
      }
      if (change.mode === 'update') {
        return {
          valid: false,
          status: 400,
          message: `Cannot update transaction: it would leave insufficient balance on ${dateLabel} (available: ${available}, expense: ${needed}).`,
        };
      }
      if (change.mode === 'delete') {
        return {
          valid: false,
          status: 400,
          message: `Cannot delete this income because later transactions rely on it. On ${dateLabel}, balance would drop below zero (available: ${available}, expense: ${needed}).`,
        };
      }
      if (change.mode === 'initialBalance') {
        return {
          valid: false,
          status: 400,
          message: `Cannot reduce initial balance to ${formatCurrency(effectiveInitial, currency)}: your balance would drop below zero on ${dateLabel} (available: ${available}, expense: ${needed}).`,
        };
      }
    }
  }

  return {
    valid: true,
    resultingBalance: fromCents(runningCents),
  };
}

/**
 * Compute running opening balance right before a specific UTC timestamp.
 */
export async function getBalanceBefore(userId, initialBalance, dateObj) {
  const uid = toObjectId(userId);
  const [result] = await Transaction.aggregate([
    {
      $match: {
        userId: uid,
        transactionDate: { $lt: dateObj },
      },
    },
    {
      $group: {
        _id: null,
        income: { $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] } },
        expense: { $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] } },
      },
    },
  ]);

  const cents =
    toCents(initialBalance) +
    toCents(result?.income || 0) -
    toCents(result?.expense || 0);

  return fromCents(cents);
}
