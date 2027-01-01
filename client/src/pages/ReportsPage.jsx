import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CalendarRange,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  Landmark,
  Wallet,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatCompactMoney, formatMoney } from '../utils/format';
import {
  formatDisplayDate,
  formatDisplayDateLong,
  formatDisplayTime,
  formatMonthTitle,
  getCurrentMonthIST,
  getTodayIST,
  shiftDate,
  shiftMonth,
} from '../utils/date';
import { CHART_COLORS } from '../utils/categories';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function ReportsPage() {
  const { currency, dataVersion } = useAuth();
  const { resolvedTheme } = useTheme();

  const [tab, setTab] = useState('monthly'); // daily | weekly | monthly
  const [selectedDate, setSelectedDate] = useState(getTodayIST());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthIST());

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isDark = resolvedTheme === 'dark';
  const gridColor = isDark ? '#1e293b' : '#f1f5f9';
  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    borderRadius: '12px',
    color: isDark ? '#f8fafc' : '#0f172a',
    fontSize: '12px',
  };

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let res;
      if (tab === 'daily') {
        res = await api.get('/reports/daily', { params: { date: selectedDate } });
      } else if (tab === 'weekly') {
        res = await api.get('/reports/weekly', { params: { date: selectedDate } });
      } else {
        res = await api.get('/reports/monthly', { params: { month: selectedMonth } });
      }
      setReport(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load report.');
    } finally {
      setLoading(false);
    }
  }, [tab, selectedDate, selectedMonth]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport, dataVersion]);

  const summary = report?.summary || {
    openingBalance: 0,
    totalIncome: 0,
    totalExpense: 0,
    netChange: 0,
    closingBalance: 0,
    transactionCount: 0,
  };

  const categories = report?.categoryBreakdown || [];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Financial Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Analyze daily, weekly, and monthly income, spending, and historical balances (IST)
          </p>
        </div>

        {/* Report Type Tabs */}
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {[
            { id: 'daily', label: 'Daily', icon: Calendar },
            { id: 'weekly', label: 'Weekly', icon: CalendarRange },
            { id: 'monthly', label: 'Monthly', icon: CalendarDays },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                tab === id
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Period Selector */}
      <div className="card flex flex-col items-start justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {tab === 'daily'
              ? 'Daily Report'
              : tab === 'weekly'
                ? 'Weekly Report (Mon – Sun)'
                : 'Monthly Report'}
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
            {tab === 'daily' && formatDisplayDateLong(selectedDate)}
            {tab === 'weekly' &&
              report?.startDate &&
              `${formatDisplayDate(report.startDate)} – ${formatDisplayDate(report.endDate)}`}
            {tab === 'monthly' && formatMonthTitle(selectedMonth)}
          </h2>
        </div>

        {tab === 'monthly' ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedMonth(shiftMonth(selectedMonth, -1))}
              className="btn-secondary px-2.5 py-2"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="input-field w-auto py-2 font-medium"
            />
            <button
              type="button"
              onClick={() => setSelectedMonth(shiftMonth(selectedMonth, 1))}
              className="btn-secondary px-2.5 py-2"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate(shiftDate(selectedDate, tab === 'weekly' ? -7 : -1))}
              className="btn-secondary px-2.5 py-2"
              aria-label={tab === 'weekly' ? 'Previous week' : 'Previous day'}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="input-field w-auto py-2 font-medium"
            />
            <button
              type="button"
              onClick={() => setSelectedDate(shiftDate(selectedDate, tab === 'weekly' ? 7 : 1))}
              className="btn-secondary px-2.5 py-2"
              aria-label={tab === 'weekly' ? 'Next week' : 'Next day'}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <LoadingSpinner label="Generating report..." />
      ) : error ? (
        <div className="card p-8 text-center">
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
          <button type="button" onClick={fetchReport} className="btn-primary mt-4">
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              title="Opening Balance"
              value={formatMoney(summary.openingBalance, currency)}
              icon={Landmark}
              tone="slate"
            />
            <StatCard
              title="Total Income"
              value={formatMoney(summary.totalIncome, currency)}
              icon={TrendingUp}
              tone="income"
            />
            <StatCard
              title="Total Expenses"
              value={formatMoney(summary.totalExpense, currency)}
              icon={TrendingDown}
              tone="expense"
            />
            <StatCard
              title="Net Change"
              value={formatMoney(summary.netChange, currency, { showSign: true })}
              subtitle={`${summary.transactionCount} transactions`}
              tone={
                summary.netChange > 0
                  ? 'income'
                  : summary.netChange < 0
                    ? 'expense'
                    : 'neutral'
              }
            />
            <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-700 p-5 text-white shadow-sm">
              <div className="flex items-start justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo-100">
                    Closing Balance
                  </p>
                  <p className="mt-2 truncate text-2xl font-bold tracking-tight tabular-nums">
                    {formatMoney(summary.closingBalance, currency)}
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                  <Wallet className="h-5 w-5" />
                </div>
              </div>
            </div>
          </div>

          {/* Weekly / Monthly Charts */}
          {(tab === 'weekly' || tab === 'monthly') && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="card p-5 lg:col-span-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {tab === 'weekly' ? 'Daily Breakdown (Week)' : 'Daily Income & Spending (Month)'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Green for income, red for expenses
                </p>
                <div className="mt-4 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report?.dailyBreakdown || []}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: axisColor, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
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
                        labelFormatter={(_label, payload) =>
                          payload?.[0]?.payload?.date
                            ? formatDisplayDate(payload[0].payload.date)
                            : ''
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Category-wise Expense Breakdown */}
              <div className="card p-5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Expense Categories
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Share of total spending
                </p>
                {categories.length > 0 ? (
                  <>
                    <div className="mt-2 h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categories}
                            dataKey="total"
                            nameKey="category"
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={74}
                            paddingAngle={3}
                          >
                            {categories.map((entry, idx) => (
                              <Cell
                                key={entry.category}
                                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                                stroke="none"
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={tooltipStyle}
                            formatter={(val) => formatMoney(val, currency)}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 max-h-48 space-y-2 overflow-y-auto pr-1">
                      {categories.map((cat, idx) => (
                        <div key={cat.category} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{
                                  backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                                }}
                              />
                              {cat.category}
                            </span>
                            <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                              {formatMoney(cat.total, currency)}{' '}
                              <span className="font-normal text-slate-400">
                                ({cat.percentage}%)
                              </span>
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, cat.percentage)}%`,
                                backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="flex h-56 items-center justify-center text-sm text-slate-400">
                    No expenses recorded for this period
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Weekly Daily Breakdown Table */}
          {tab === 'weekly' && (
            <div className="card overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Daily Breakdown Table
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                      <th className="px-5 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Opening</th>
                      <th className="px-4 py-3 text-right">Income</th>
                      <th className="px-4 py-3 text-right">Expenses</th>
                      <th className="px-4 py-3 text-right">Net</th>
                      <th className="px-5 py-3 text-right">Closing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {(report?.dailyBreakdown || []).map((row) => (
                      <tr
                        key={row.date}
                        className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                          {row.day}, {formatDisplayDate(row.date)}
                          {row.count > 0 && (
                            <span className="ml-2 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                              {row.count}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-400">
                          {formatMoney(row.openingBalance, currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {row.income > 0 ? `+${formatMoney(row.income, currency)}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                          {row.expense > 0 ? `-${formatMoney(row.expense, currency)}` : '—'}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-semibold tabular-nums ${
                            row.netChange > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : row.netChange < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-400'
                          }`}
                        >
                          {row.netChange !== 0
                            ? formatMoney(row.netChange, currency, { showSign: true })
                            : '—'}
                        </td>
                        <td className="px-5 py-3 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                          {formatMoney(row.closingBalance, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Daily Report Transactions */}
          {tab === 'daily' && (
            <div className="card overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Transactions on {formatDisplayDate(selectedDate)}
                </h3>
              </div>
              {!report?.transactions?.length ? (
                <div className="p-6">
                  <EmptyState
                    icon={Calendar}
                    title="No transactions on this date"
                    description="The closing balance remains equal to the opening balance."
                  />
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {report.transactions.map((tx) => {
                    const isIncome = tx.type === 'income';
                    return (
                      <div
                        key={tx._id}
                        className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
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
                            <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                              {tx.reason}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {tx.category} · {formatDisplayTime(tx.time)}
                            </p>
                          </div>
                        </div>
                        <p
                          className={`shrink-0 font-bold tabular-nums ${
                            isIncome
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatMoney(tx.amount, currency)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Monthly Category Table */}
          {tab === 'monthly' && categories.length > 0 && (
            <div className="card overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Monthly Category-wise Expense Summary
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                      <th className="px-5 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Transactions</th>
                      <th className="px-4 py-3 text-right">Share</th>
                      <th className="px-5 py-3 text-right">Total Spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {categories.map((cat, idx) => (
                      <tr key={cat.category}>
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{
                                backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                              }}
                            />
                            {cat.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-400">
                          {cat.count}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-400">
                          {cat.percentage}%
                        </td>
                        <td className="px-5 py-3 text-right font-bold tabular-nums text-rose-600 dark:text-rose-400">
                          {formatMoney(cat.total, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
