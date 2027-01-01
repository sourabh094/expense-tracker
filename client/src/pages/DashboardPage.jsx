import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Landmark,
  PlusCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Receipt,
  ArrowRight,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { formatCompactMoney, formatMoney } from '../utils/format';
import { formatDisplayDate, formatDisplayTime } from '../utils/date';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import TransactionModal from '../components/TransactionModal';
import ConfirmModal from '../components/ConfirmModal';

export default function DashboardPage() {
  const { user, currency, dataVersion, updateUserSummary, bumpDataVersion } = useAuth();
  const { resolvedTheme } = useTheme();
  const { toast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingTx, setEditingTx] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingTx, setDeletingTx] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const isDark = resolvedTheme === 'dark';
  const gridColor = isDark ? '#1e293b' : '#f1f5f9';
  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    borderRadius: '12px',
    color: isDark ? '#f8fafc' : '#0f172a',
    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.15)',
    fontSize: '12px',
  };

  const fetchDashboard = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/dashboard/summary');
      setData(res.data);
      if (res.data.balance) {
        updateUserSummary(res.data.balance);
      }
    } catch (err) {
      setError(err.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [updateUserSummary]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard, dataVersion]);

  const handleEditSubmit = async (payload) => {
    setSavingEdit(true);
    try {
      const res = await api.put(`/transactions/${editingTx._id}`, payload);
      if (res.data.balanceSummary) {
        updateUserSummary(res.data.balanceSummary);
      }
      toast.success('Transaction updated.');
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
      toast.success('Transaction deleted.');
      setDeletingTx(null);
      bumpDataVersion();
    } catch (err) {
      toast.error(err.message || 'Could not delete transaction.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading your financial dashboard..." />;
  }

  if (error) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
        <button type="button" onClick={fetchDashboard} className="btn-primary mt-4">
          Retry
        </button>
      </div>
    );
  }

  const balance = data?.balance || {
    initialBalance: 0,
    totalIncome: 0,
    totalExpense: 0,
    currentBalance: 0,
    transactionCount: 0,
  };
  const today = data?.todaySummary || {
    date: '',
    totalIncome: 0,
    totalExpense: 0,
    netChange: 0,
    transactionCount: 0,
  };
  const recent = data?.recentTransactions || [];
  const hasPieData = (balance.totalIncome || 0) > 0 || (balance.totalExpense || 0) > 0;
  const pieData = [
    { name: 'Income', value: balance.totalIncome, color: '#10b981' },
    { name: 'Expenses', value: balance.totalExpense, color: '#f43f5e' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Hello, {user?.name?.split(' ')[0] || 'there'}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
            <CalendarDays className="h-4 w-4" />
            {formatDisplayDate(today.date)} · Asia/Kolkata (IST)
          </p>
        </div>
        <Link to="/add" className="btn-primary shrink-0">
          <PlusCircle className="h-4 w-4" />
          Add Transaction
        </Link>
      </div>

      {/* Section A: Balance Overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-gradient-to-br from-brand-600 via-indigo-600 to-indigo-700 p-5 text-white shadow-lg shadow-indigo-500/20 transition hover:shadow-xl">
          <div className="flex items-start justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-100">
                Current Balance
              </p>
              <p className="mt-2 truncate text-3xl font-extrabold tracking-tight tabular-nums">
                {formatMoney(balance.currentBalance, currency)}
              </p>
              <p className="mt-1 text-xs text-indigo-100/90">
                {balance.transactionCount}{' '}
                {balance.transactionCount === 1 ? 'transaction' : 'transactions'} recorded
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
              <Wallet className="h-5 w-5 text-white" />
            </div>
          </div>
        </div>

        <StatCard
          title="Initial Balance"
          value={formatMoney(balance.initialBalance, currency)}
          subtitle="Starting balance"
          icon={Landmark}
          tone="slate"
        />
        <StatCard
          title="Total Income"
          value={formatMoney(balance.totalIncome, currency)}
          subtitle="All money added"
          icon={TrendingUp}
          tone="income"
        />
        <StatCard
          title="Total Expenses"
          value={formatMoney(balance.totalExpense, currency)}
          subtitle="All money spent"
          icon={TrendingDown}
          tone="expense"
        />
      </div>

      {/* Section B: Today's Summary */}
      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Today&apos;s Summary
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Financial activity for {formatDisplayDate(today.date)}
            </p>
          </div>
          <Link
            to={`/history?date=${today.date}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            View Today&apos;s Ledger
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Added Today
            </p>
            <p className="mt-1.5 truncate text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
              {formatMoney(today.totalIncome, currency, { showSign: today.totalIncome > 0 })}
            </p>
          </div>
          <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-4 dark:border-rose-900/50 dark:bg-rose-950/30">
            <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
              Spent Today
            </p>
            <p className="mt-1.5 truncate text-xl font-bold tabular-nums text-rose-700 dark:text-rose-300">
              {formatMoney(today.totalExpense, currency)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Net Change Today
            </p>
            <p
              className={`mt-1.5 truncate text-xl font-bold tabular-nums ${
                today.netChange > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : today.netChange < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-800 dark:text-slate-200'
              }`}
            >
              {formatMoney(today.netChange, currency, { showSign: true })}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Transactions Today
            </p>
            <p className="mt-1.5 flex items-center gap-2 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              <Receipt className="h-4 w-4 text-slate-400" />
              {today.transactionCount}
            </p>
          </div>
        </div>
      </div>

      {/* Section D: Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Income vs Expenses Donut */}
        <div className="card p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Income vs Expenses
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">All-time comparison</p>
          <div className="mt-4 h-64">
            {hasPieData ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={86}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val) => formatMoney(val, currency)}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                Add transactions to view breakdown
              </div>
            )}
          </div>
        </div>

        {/* Daily Spending Chart (last 14 days) */}
        <div className="card p-5 lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Daily Spending &amp; Income
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Last 14 days (IST)</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.charts?.daily || []} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactMoney(v, currency)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val, name) => [
                    formatMoney(val, currency),
                    name === 'income' ? 'Income' : 'Expenses',
                  ]}
                  labelFormatter={(label, payload) =>
                    payload?.[0]?.payload?.date
                      ? formatDisplayDate(payload[0].payload.date)
                      : label
                  }
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="income"
                  name="Income"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#incomeGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Expenses"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  fill="url(#expenseGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Monthly Income vs Expense Chart */}
      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Monthly Income &amp; Expenses
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Last 6 months overview</p>
          </div>
          <Link
            to="/reports"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            Detailed Reports
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.charts?.monthly || []} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatCompactMoney(v, currency)}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(val, name) => [
                  formatMoney(val, currency),
                  name === 'income' ? 'Income' : 'Expenses',
                ]}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={38} />
              <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} maxBarSize={38} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Section C: Recent Transactions */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recent Transactions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Latest 8 recorded entries</p>
          </div>
          <Link
            to="/history"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            See all
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No transactions yet"
              description="Start by adding your first income or expense to track your balance."
              action={
                <Link to="/add" className="btn-primary">
                  <PlusCircle className="h-4 w-4" />
                  Add First Transaction
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-3">Transaction</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {recent.map((tx) => {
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
                          <div>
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
        )}
      </div>

      {/* Edit & Delete Modals */}
      <TransactionModal
        open={Boolean(editingTx)}
        transaction={editingTx}
        currency={currency}
        availableBalance={balance.currentBalance}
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
              )})? All historical and current balances will be recalculated automatically.`
            : ''
        }
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeletingTx(null)}
      />
    </div>
  );
}
