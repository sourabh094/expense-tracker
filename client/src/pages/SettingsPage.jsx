import { useState } from 'react';
import {
  User,
  Landmark,
  Coins,
  Sun,
  Moon,
  Monitor,
  Save,
  Info,
  LogOut,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { CURRENCIES, formatMoney, getCurrencyMeta } from '../utils/format';
import ConfirmModal from '../components/ConfirmModal';

export default function SettingsPage() {
  const { user, currency, updateUser, bumpDataVersion, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [selectedCurrency, setSelectedCurrency] = useState(currency);
  const [savingProfile, setSavingProfile] = useState(false);

  const [newInitialBalance, setNewInitialBalance] = useState(
    String(user?.initialBalance ?? 0)
  );
  const [confirmBalanceOpen, setConfirmBalanceOpen] = useState(false);
  const [savingBalance, setSavingBalance] = useState(false);

  const currencyMeta = getCurrencyMeta(selectedCurrency);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error('Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.put('/auth/profile', {
        name: name.trim(),
        currency: selectedCurrency,
        theme,
      });
      updateUser(res.data.user);
      toast.success('Profile and preferences saved.');
    } catch (err) {
      toast.error(err.message || 'Failed to update settings.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleThemeChange = async (nextTheme) => {
    setTheme(nextTheme);
    try {
      const res = await api.put('/auth/profile', { theme: nextTheme });
      updateUser(res.data.user);
    } catch {
      // Theme still persisted locally
    }
  };

  const handleRequestBalanceChange = (e) => {
    e.preventDefault();
    const parsed = Number(newInitialBalance);
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error('Initial balance must be a valid non-negative number.');
      return;
    }
    if (Math.round(parsed * 100) / 100 === user?.initialBalance) {
      toast.info('Initial balance is unchanged.');
      return;
    }
    setConfirmBalanceOpen(true);
  };

  const handleConfirmBalanceChange = async () => {
    setSavingBalance(true);
    try {
      const parsed = Math.round(Number(newInitialBalance) * 100) / 100;
      const res = await api.put('/auth/initial-balance', { initialBalance: parsed });
      updateUser(res.data.user);
      setNewInitialBalance(String(res.data.user.initialBalance));
      bumpDataVersion();
      toast.success('Initial balance updated. All historical balances have been recalculated.');
      setConfirmBalanceOpen(false);
    } catch (err) {
      toast.error(err.message || 'Failed to update initial balance.');
      setConfirmBalanceOpen(false);
    } finally {
      setSavingBalance(false);
    }
  };

  const parsedNew = Number(newInitialBalance);
  const currentBalance = user?.balanceSummary?.currentBalance ?? user?.initialBalance ?? 0;
  const previewDiff = Number.isFinite(parsedNew)
    ? parsedNew - (user?.initialBalance ?? 0)
    : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your profile, initial balance, currency, and appearance
        </p>
      </div>

      {/* Profile & Currency */}
      <form onSubmit={handleSaveProfile} className="card p-6 space-y-5">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/70 dark:text-brand-400">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Profile &amp; Currency
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your account details and display currency
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-name" className="label-text">
              Full Name
            </label>
            <input
              id="settings-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="settings-email" className="label-text">
              Email Address
            </label>
            <input
              id="settings-email"
              type="email"
              disabled
              value={user?.email || ''}
              className="input-field"
            />
          </div>
        </div>

        <div className="sm:max-w-xs">
          <label htmlFor="settings-currency" className="label-text">
            <span className="inline-flex items-center gap-1.5">
              <Coins className="h-3.5 w-3.5" />
              Currency
            </span>
          </label>
          <select
            id="settings-currency"
            value={selectedCurrency}
            onChange={(e) => setSelectedCurrency(e.target.value)}
            className="input-field"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} — {c.name} ({c.code})
              </option>
            ))}
          </select>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={savingProfile} className="btn-primary">
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Initial Balance */}
      <form onSubmit={handleRequestBalanceChange} className="card p-6 space-y-4">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Initial Balance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current starting balance:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {formatMoney(user?.initialBalance ?? 0, currency)}
              </strong>
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3.5 text-xs leading-relaxed text-indigo-800 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <p>
            Your current balance is never stored separately. Changing your initial balance
            shifts your starting point and recalculates <strong>every</strong> opening,
            closing, and current balance across your entire history using:{' '}
            <span className="font-semibold">Initial + Income − Expenses</span>.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 sm:max-w-xs">
            <label htmlFor="settings-init-balance" className="label-text">
              New Initial Balance ({currencyMeta.code})
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                {currencyMeta.symbol}
              </span>
              <input
                id="settings-init-balance"
                type="number"
                step="0.01"
                min="0"
                required
                value={newInitialBalance}
                onChange={(e) => setNewInitialBalance(e.target.value)}
                className="input-field pl-8 font-semibold tabular-nums"
              />
            </div>
          </div>
          <button type="submit" className="btn-secondary">
            Update Initial Balance
          </button>
        </div>
      </form>

      {/* Theme */}
      <div className="card p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Appearance</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Choose your preferred color theme
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            { id: 'light', label: 'Light', icon: Sun },
            { id: 'dark', label: 'Dark', icon: Moon },
            { id: 'system', label: 'System', icon: Monitor },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleThemeChange(id)}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 px-4 py-4 text-sm font-semibold transition ${
                theme === id
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Session */}
      <div className="card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Sign Out</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Log out of your Ledgerly account on this device
          </p>
        </div>
        <button type="button" onClick={logout} className="btn-danger">
          <LogOut className="h-4 w-4" />
          Log Out
        </button>
      </div>

      {/* Confirm Initial Balance Change Modal */}
      <ConfirmModal
        open={confirmBalanceOpen}
        title="Confirm Initial Balance Change"
        message={`Change initial balance from ${formatMoney(
          user?.initialBalance ?? 0,
          currency
        )} to ${formatMoney(
          parsedNew,
          currency
        )}? Your current balance will change from ${formatMoney(
          currentBalance,
          currency
        )} to ${formatMoney(
          currentBalance + previewDiff,
          currency
        )}, and all historical opening/closing balances will update accordingly.`}
        confirmLabel="Yes, Update Balance"
        variant="warning"
        loading={savingBalance}
        onConfirm={handleConfirmBalanceChange}
        onClose={() => setConfirmBalanceOpen(false)}
      />
    </div>
  );
}
