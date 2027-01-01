import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Trash2,
  PlusCircle,
  RotateCcw,
  Landmark,
  Wallet,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatMoney } from '../utils/format';
import {
  formatDisplayDate,
  formatDisplayDateLong,
  formatDisplayTime,
  getTodayIST,
  shiftDate,
} from '../utils/date';
import { ALL_CATEGORIES } from '../utils/categories';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import TransactionModal from '../components/TransactionModal';
import ConfirmModal from '../components/ConfirmModal';

export default function HistoryPage() {
  const { user, currency, dataVersion, updateUserSummary, bumpDataVersion } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialDateParam = searchParams.get('date');
  const [mode, setMode] = useState(initialDateParam ? 'day' : 'day');
  const [selectedDate, setSelectedDate] = useState(initialDateParam || getTodayIST());

  // Search & filter state
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState(ALL_CATEGORIES);
  const [transactions, setTransactions] = useState([]);
  const [daySummary, setDaySummary] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingTx, setEditingTx] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingTx, setDeletingTx] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const availableBalance = user?.balanceSummary?.currentBalance ?? user?.initialBalance ?? 0;

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch user categories (including custom)
  useEffect(() => {
    let active = true;
    api
      .get('/transactions/categories')
      .then((res) => {
        if (active && res.data?.categories?.all) {
          setCategories(res.data.categories.all);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dataVersion]);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: mode === 'day' ? 50 : 12,
        sort,
      };
      if (mode === 'day') {
        params.date = selectedDate;
      } else {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }
      if (typeFilter !== 'all') params.type = typeFilter;
      if (categoryFilter !== 'all') params.category = categoryFilter;
      if (search) params.search = search;

      const res = await api.get('/transactions', { params });
      setTransactions(res.data.transactions || []);
      setDaySummary(res.data.daySummary || null);
      setPagination(res.data.pagination || null);
    } catch (err) {
      setError(err.message || 'Failed to load transactions.');
    } finally {
      setLoading(false);
    }
  }, [mode, selectedDate, startDate, endDate, typeFilter, categoryFilter, search, sort, page]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions, dataVersion]);

  const handleDateChange = (newDate) => {
    if (!newDate) return;
    setSelectedDate(newDate);
    setPage(1);
    setSearchParams({ date: newDate });
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setStartDate('');
    setEndDate('');
    setSort('newest');
    setPage(1);
  };

  const handleEditSubmit = async (payload) => {
    setSavingEdit(true);
    try {
      const res = await api.put(`/transactions/${editingTx._id}`, payload);
      if (res.data.balanceSummary) {
        updateUserSummary(res.data.balanceSummary);
      }
      toast.success('Transaction updated and balances recalculated.');
      setEditingTx(null);
      bumpDataVersion();
    } catch (err) {
      toast.error(err.message || 'Could not update transaction.');
      throw err;
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTx) return;
    setDeleting(true);
    try {
      const res = await api.delete(`/transactions/${deletingTx._id}`);
      if (res.data.balanceSummary) {
        updateUserSummary(res.data.balanceSummary);
      }
      toast.success('Transaction deleted and balances recalculated.');
      setDeletingTx(null);
      bumpDataVersion();
    } catch (err) {
      toast.error(err.message || 'Could not delete transaction.');
    } finally {
      setDeleting(false);
    }
  };

  const isToday = selectedDate === getTodayIST();

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Transaction History
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Inspect date-wise opening &amp; closing balances or search all transactions (IST)
          </p>
        </div>
        <Link to="/add" className="btn-primary shrink-0">
          <PlusCircle className="h-4 w-4" />
          Add Transaction
        </Link>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => {
            setMode('day');
            setPage(1);
          }}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            mode === 'day'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Calendar className="h-4 w-4" />
          Date-wise Ledger
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('all');
            setPage(1);
            setSearchParams({});
          }}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            mode === 'all'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Filter className="h-4 w-4" />
          All &amp; Date Range
        </button>
      </div>

      {/* Day Picker + Historical Balance Summary */}
      {mode === 'day' && (
        <div className="space-y-4">
          <div className="card flex flex-col items-start justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Selected Date
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
                {formatDisplayDateLong(selectedDate)}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleDateChange(shiftDate(selectedDate, -1))}
                className="btn-secondary px-2.5 py-2"
                title="Previous day"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="input-field w-auto py-2 font-medium"
                aria-label="Select date"
              />
              <button
                type="button"
                onClick={() => handleDateChange(shiftDate(selectedDate, 1))}
                className="btn-secondary px-2.5 py-2"
                title="Next day"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {!isToday && (
                <button
                  type="button"
                  onClick={() => handleDateChange(getTodayIST())}
                  className="btn-secondary py-2 text-xs font-semibold text-brand-600 dark:text-brand-400"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          {daySummary && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <div className="card p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <Landmark className="h-3.5 w-3.5" />
                  Opening Balance
                </p>
                <p className="mt-1.5 truncate text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatMoney(daySummary.openingBalance, currency)}
                </p>
              </div>
              <div className="card border-emerald-100 bg-emerald-50/50 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                  Money Added
                </p>
                <p className="mt-1.5 truncate text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatMoney(daySummary.totalIncome, currency, {
                    showSign: daySummary.totalIncome > 0,
                  })}
                </p>
              </div>
              <div className="card border-rose-100 bg-rose-50/50 p-4 dark:border-rose-900/40 dark:bg-rose-950/20">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-400">
                  Money Spent
                </p>
                <p className="mt-1.5 truncate text-lg font-bold tabular-nums text-rose-700 dark:text-rose-300">
                  {formatMoney(daySummary.totalExpense, currency)}
                </p>
              </div>
              <div className="card p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Net Change
                </p>
                <p
                  className={`mt-1.5 truncate text-lg font-bold tabular-nums ${
                    daySummary.netChange > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : daySummary.netChange < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {formatMoney(daySummary.netChange, currency, { showSign: true })}
                </p>
              </div>
              <div className="col-span-2 rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-700 p-4 text-white shadow-sm lg:col-span-1">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-indigo-100">
                  <Wallet className="h-3.5 w-3.5" />
                  Closing Balance
                </p>
                <p className="mt-1.5 truncate text-lg font-extrabold tabular-nums">
                  {formatMoney(daySummary.closingBalance, currency)}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by reason..."
              className="input-field pl-10"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="input-field"
            aria-label="Filter by type"
          >
            <option value="all">All Types</option>
            <option value="income">Income Only</option>
            <option value="expense">Expense Only</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="input-field"
            aria-label="Filter by category"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="input-field"
            aria-label="Sort order"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>

          <button type="button" onClick={resetFilters} className="btn-secondary">
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        </div>

        {mode === 'all' && (
          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
            <div>
              <label htmlFor="range-start" className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                From Date
              </label>
              <input
                id="range-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="input-field py-2"
              />
            </div>
            <div>
              <label htmlFor="range-end" className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                To Date
              </label>
              <input
                id="range-end"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="input-field py-2"
              />
            </div>
          </div>
        )}
      </div>

      {/* Transactions Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading transactions..." />
        ) : error ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
            <button type="button" onClick={fetchTransactions} className="btn-primary mt-4">
              Retry
            </button>
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Calendar}
              title={
                mode === 'day'
                  ? `No transactions on ${formatDisplayDate(selectedDate)}`
                  : 'No matching transactions'
              }
              description={
                mode === 'day'
                  ? 'Your closing balance equals your opening balance for this day.'
                  : 'Try adjusting your search or filter criteria.'
              }
              action={
                <Link to="/add" className="btn-primary">
                  <PlusCircle className="h-4 w-4" />
                  Add Transaction
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <th className="px-5 py-3">Transaction</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Date &amp; Time (IST)</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {transactions.map((tx) => {
                    const isIncome = tx.type === 'income';
                    return (
                      <tr
                        key={tx._id}
                        className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                isIncome
                                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                                  : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                              }`}
                            >
                              {isIncome ? (
                                <ArrowDownLeft className="h-4 w-4" />
                              ) : (
                                <ArrowUpRight className="h-4 w-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-slate-100">
                                {tx.reason}
                              </p>
                              <p
                                className={`text-xs font-medium capitalize ${
                                  isIncome
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {tx.type}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {tx.category}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                          <p className="font-medium text-slate-700 dark:text-slate-300">
                            {formatDisplayDate(tx.date)}
                          </p>
                          <p className="text-xs">{formatDisplayTime(tx.time)}</p>
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-bold tabular-nums ${
                            isIncome
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatMoney(tx.amount, currency)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingTx(tx)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-400"
                              title="Edit transaction"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTx(tx)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                              title="Delete transaction"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Edit & Delete Modals */}
      <TransactionModal
        open={Boolean(editingTx)}
        transaction={editingTx}
        currency={currency}
        availableBalance={availableBalance}
        submitting={savingEdit}
        onSubmit={handleEditSubmit}
        onClose={() => setEditingTx(null)}
      />

      <ConfirmModal
        open={Boolean(deletingTx)}
        title="Delete Transaction"
        message={
          deletingTx
            ? `Are you sure you want to delete "${deletingTx.reason}" (${formatMoney(
                deletingTx.amount,
                currency
              )})? All historical opening and closing balances from ${formatDisplayDate(
                deletingTx.date
              )} onward will be recalculated.`
            : ''
        }
        confirmLabel="Delete Transaction"
        variant="danger"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeletingTx(null)}
      />
    </div>
  );
}
