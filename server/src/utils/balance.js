import { query } from '../config/db.js';
import { fromCents, roundMoney, toCents, formatCurrency } from './money.js';
import { formatISTDisplayDate, getISTDateString } from './timezone.js';

export async function computeOverallSummary(userId, initialBalance) {
  const { rows } = await query(`SELECT
    COALESCE(SUM(amount) FILTER (WHERE type='income'),0) AS income,
    COALESCE(SUM(amount) FILTER (WHERE type='expense'),0) AS expense,
    COUNT(*) AS count FROM transactions WHERE user_id=$1`, [userId]);
  const totalIncome = roundMoney(Number(rows[0].income));
  const totalExpense = roundMoney(Number(rows[0].expense));
  const initial = roundMoney(initialBalance);
  return { initialBalance: initial, totalIncome, totalExpense,
    currentBalance: fromCents(toCents(initial) + toCents(totalIncome) - toCents(totalExpense)),
    transactionCount: Number(rows[0].count) };
}

export async function computeRangeSummary(userId, initialBalance, start, end) {
  const { rows } = await query(`SELECT
    COALESCE(SUM(amount) FILTER (WHERE type='income' AND transaction_date < $2),0) AS before_income,
    COALESCE(SUM(amount) FILTER (WHERE type='expense' AND transaction_date < $2),0) AS before_expense,
    COALESCE(SUM(amount) FILTER (WHERE type='income' AND transaction_date >= $2 AND transaction_date <= $3),0) AS income,
    COALESCE(SUM(amount) FILTER (WHERE type='expense' AND transaction_date >= $2 AND transaction_date <= $3),0) AS expense,
    COUNT(*) FILTER (WHERE transaction_date >= $2 AND transaction_date <= $3) AS count
    FROM transactions WHERE user_id=$1 AND transaction_date <= $3`, [userId, start, end]);
  const r = rows[0];
  const opening = toCents(initialBalance) + toCents(Number(r.before_income)) - toCents(Number(r.before_expense));
  const income = toCents(Number(r.income));
  const expense = toCents(Number(r.expense));
  return { openingBalance: fromCents(opening), totalIncome: fromCents(income), totalExpense: fromCents(expense),
    netChange: fromCents(income-expense), closingBalance: fromCents(opening+income-expense), transactionCount: Number(r.count) };
}

export async function validateBalanceChange(userId, initialBalance, currency = 'INR', change) {
  const { rows } = await query(`SELECT id, type, amount, transaction_date AS "transactionDate", created_at AS "createdAt", reason
    FROM transactions WHERE user_id=$1 ORDER BY transaction_date, created_at`, [userId]);
  let effectiveInitial = initialBalance;
  const simulated = rows.map(tx => ({ id: String(tx.id), type: tx.type, amountCents: toCents(Number(tx.amount)), transactionDate: new Date(tx.transactionDate), createdAt: new Date(tx.createdAt), reason: tx.reason }));
  if (change.mode === 'add') simulated.push({ id: '__new__', type: change.transaction.type, amountCents: toCents(change.transaction.amount), transactionDate: new Date(change.transaction.transactionDate), createdAt: new Date(Date.now()+1000), reason: change.transaction.reason });
  else if (change.mode === 'update') {
    const idx = simulated.findIndex(tx => tx.id === String(change.transactionId));
    if (idx < 0) return { valid: false, status: 404, message: 'Transaction not found.' };
    simulated[idx] = { ...simulated[idx], type: change.transaction.type, amountCents: toCents(change.transaction.amount), transactionDate: new Date(change.transaction.transactionDate), reason: change.transaction.reason };
  } else if (change.mode === 'delete') {
    const idx = simulated.findIndex(tx => tx.id === String(change.transactionId));
    if (idx < 0) return { valid: false, status: 404, message: 'Transaction not found.' };
    simulated.splice(idx,1);
  } else if (change.mode === 'initialBalance') effectiveInitial = change.newInitialBalance;
  simulated.sort((a,b) => a.transactionDate-b.transactionDate || a.createdAt-b.createdAt);
  let running = toCents(effectiveInitial);
  if (running < 0) return { valid:false, status:400, message:'Initial balance cannot be negative.' };
  for (const tx of simulated) {
    const previous = running;
    running += tx.type === 'income' ? tx.amountCents : -tx.amountCents;
    if (running < 0) {
      const date = formatISTDisplayDate(getISTDateString(tx.transactionDate));
      const available = formatCurrency(fromCents(previous),currency);
      const needed = formatCurrency(fromCents(tx.amountCents),currency);
      const messages = {
        add: tx.id === '__new__' ? `Insufficient balance on ${date}. Available balance is ${available}, but you tried to spend ${needed}.` : `Cannot add this expense because it would leave insufficient balance on ${date} (available: ${available}, expense: ${needed}).`,
        update: `Cannot update transaction: it would leave insufficient balance on ${date} (available: ${available}, expense: ${needed}).`,
        delete: `Cannot delete this income because later transactions rely on it. On ${date}, balance would drop below zero (available: ${available}, expense: ${needed}).`,
        initialBalance: `Cannot reduce initial balance to ${formatCurrency(effectiveInitial,currency)}: your balance would drop below zero on ${date} (available: ${available}, expense: ${needed}).`,
      };
      return { valid:false, status:400, message:messages[change.mode] };
    }
  }
  return { valid:true, resultingBalance:fromCents(running) };
}

export async function getBalanceBefore(userId, initialBalance, dateObj) {
  const { rows } = await query(`SELECT COALESCE(SUM(amount) FILTER (WHERE type='income'),0) AS income,
    COALESCE(SUM(amount) FILTER (WHERE type='expense'),0) AS expense FROM transactions WHERE user_id=$1 AND transaction_date < $2`, [userId,dateObj]);
  return fromCents(toCents(initialBalance) + toCents(Number(rows[0].income)) - toCents(Number(rows[0].expense)));
}
