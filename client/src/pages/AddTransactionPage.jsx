import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet, ArrowLeft } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatMoney } from '../utils/format';
import TransactionForm from '../components/TransactionForm';

export default function AddTransactionPage() {
  const { user, currency, updateUserSummary, bumpDataVersion } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const currentBalance = user?.balanceSummary?.currentBalance ?? user?.initialBalance ?? 0;

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    try {
      const res = await api.post('/transactions', payload);
      if (res.data.balanceSummary) {
        updateUserSummary(res.data.balanceSummary);
      }
      bumpDataVersion();
      toast.success(
        `${payload.type === 'income' ? 'Added' : 'Spent'} ${formatMoney(
          payload.amount,
          currency
        )} — ${payload.reason}`
      );
      return res.data;
    } catch (err) {
      toast.error(err.message || 'Could not save transaction.');
      throw err;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Add Transaction
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Record money added or spent. Date &amp; time default to now (Asia/Kolkata IST).
          </p>
        </div>

        <div className="card flex items-center gap-3 px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/70 dark:text-brand-400">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Current Balance
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
              {formatMoney(currentBalance, currency)}
            </p>
          </div>
        </div>
      </div>

      <div className="card p-6 sm:p-8">
        <TransactionForm
          currency={currency}
          availableBalance={currentBalance}
          submitting={submitting}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}
