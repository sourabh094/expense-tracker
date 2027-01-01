import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Calendar, Clock, IndianRupee, Tag, FileText } from 'lucide-react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../utils/categories';
import { getCurrentTimeIST, getTodayIST } from '../utils/date';
import { getCurrencyMeta, formatMoney } from '../utils/format';

export default function TransactionForm({
  initialValues = null,
  currency = 'INR',
  availableBalance = null,
  submitLabel,
  submitting = false,
  onSubmit,
  onCancel,
}) {
  const isEditing = Boolean(initialValues?._id || initialValues?.id);
  const currencyMeta = getCurrencyMeta(currency);

  const [type, setType] = useState(initialValues?.type || 'expense');
  const [amount, setAmount] = useState(
    initialValues?.amount !== undefined ? String(initialValues.amount) : ''
  );
  const [reason, setReason] = useState(initialValues?.reason || '');
  const [category, setCategory] = useState(
    initialValues?.category || (initialValues?.type === 'income' ? 'Personal' : 'Food')
  );
  const [customCategory, setCustomCategory] = useState('');
  const [date, setDate] = useState(initialValues?.date || getTodayIST());
  const [time, setTime] = useState(initialValues?.time || getCurrentTimeIST());
  const [error, setError] = useState('');

  const categoryList = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  useEffect(() => {
    if (!initialValues) {
      setCategory(type === 'income' ? 'Personal' : 'Food');
      setCustomCategory('');
    } else if (!categoryList.includes(category)) {
      setCategory('__custom__');
      setCustomCategory(initialValues.category || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  useEffect(() => {
    if (initialValues) {
      setType(initialValues.type || 'expense');
      setAmount(initialValues.amount !== undefined ? String(initialValues.amount) : '');
      setReason(initialValues.reason || '');
      const list = initialValues.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      if (initialValues.category && !list.includes(initialValues.category)) {
        setCategory('__custom__');
        setCustomCategory(initialValues.category);
      } else {
        setCategory(initialValues.category || (initialValues.type === 'income' ? 'Personal' : 'Food'));
        setCustomCategory('');
      }
      setDate(initialValues.date || getTodayIST());
      setTime(initialValues.time || getCurrentTimeIST());
    }
  }, [initialValues]);

  const handleSetNow = () => {
    setDate(getTodayIST());
    setTime(getCurrentTimeIST());
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid amount greater than zero.');
      return;
    }

    if (!reason.trim()) {
      setError('Please enter a reason or description for this transaction.');
      return;
    }

    const finalCategory = category === '__custom__' ? customCategory.trim() : category;
    if (!finalCategory) {
      setError('Please choose or enter a category.');
      return;
    }

    if (!date || !time) {
      setError('Please select both date and time.');
      return;
    }

    try {
      await onSubmit({
        type,
        amount: Math.round(parsedAmount * 100) / 100,
        reason: reason.trim(),
        category: finalCategory,
        date,
        time,
      });

      if (!isEditing) {
        setAmount('');
        setReason('');
        setCustomCategory('');
        setDate(getTodayIST());
        setTime(getCurrentTimeIST());
      }
    } catch (err) {
      setError(err.message || 'Failed to save transaction.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Type Toggle */}
      <div>
        <label className="label-text">Transaction Type</label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setType('income')}
            className={`flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-semibold transition-all ${
              type === 'income'
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-sm dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <ArrowDownLeft className="h-4 w-4" />
            Add Money (Income)
          </button>
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-semibold transition-all ${
              type === 'expense'
                ? 'border-rose-500 bg-rose-50 text-rose-700 shadow-sm dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <ArrowUpRight className="h-4 w-4" />
            Spend Money (Expense)
          </button>
        </div>
      </div>

      {/* Amount */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="tx-amount" className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Amount ({currencyMeta.code})
          </label>
          {availableBalance !== null && type === 'expense' && (
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Current available:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {formatMoney(availableBalance, currency)}
              </strong>
            </span>
          )}
        </div>
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-slate-400 dark:text-slate-500">
            {currencyMeta.symbol || <IndianRupee className="h-4 w-4" />}
          </span>
          <input
            id="tx-amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="input-field pl-9 text-lg font-semibold tabular-nums"
          />
        </div>
      </div>

      {/* Reason */}
      <div>
        <label htmlFor="tx-reason" className="label-text">
          Reason / Description
        </label>
        <div className="relative">
          <FileText className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            id="tx-reason"
            type="text"
            maxLength={200}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              type === 'income'
                ? 'e.g., Received money from friend'
                : 'e.g., Grocery shopping'
            }
            className="input-field pl-10"
          />
        </div>
      </div>

      {/* Category */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tx-category" className="label-text">
            Category
          </label>
          <div className="relative">
            <Tag className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <select
              id="tx-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field pl-10"
            >
              {categoryList.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="__custom__">+ Custom category...</option>
            </select>
          </div>
        </div>

        {category === '__custom__' && (
          <div>
            <label htmlFor="tx-custom-cat" className="label-text">
              Custom Category
            </label>
            <input
              id="tx-custom-cat"
              type="text"
              maxLength={50}
              required
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="e.g., Pet Care"
              className="input-field"
            />
          </div>
        )}
      </div>

      {/* Date and Time */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Date &amp; Time (Asia/Kolkata IST)
          </span>
          <button
            type="button"
            onClick={handleSetNow}
            className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
          >
            Set to Now
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              id="tx-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-field pl-10"
            />
          </div>
          <div className="relative">
            <Clock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              id="tx-time"
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="input-field pl-10"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/70 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={submitting} className="btn-secondary">
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${
            type === 'income'
              ? 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500/40'
              : 'bg-rose-600 hover:bg-rose-700 focus:ring-rose-500/40'
          }`}
        >
          {submitting
            ? 'Saving...'
            : submitLabel ||
              (isEditing
                ? 'Save Changes'
                : type === 'income'
                  ? 'Add Money'
                  : 'Record Expense')}
        </button>
      </div>
    </form>
  );
}
