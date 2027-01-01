export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'neutral',
  className = '',
}) {
  const toneStyles = {
    neutral: {
      iconWrap: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400',
      valueText: 'text-slate-900 dark:text-white',
    },
    income: {
      iconWrap: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400',
      valueText: 'text-emerald-600 dark:text-emerald-400',
    },
    expense: {
      iconWrap: 'bg-rose-50 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400',
      valueText: 'text-rose-600 dark:text-rose-400',
    },
    amber: {
      iconWrap: 'bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400',
      valueText: 'text-slate-900 dark:text-white',
    },
    slate: {
      iconWrap: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
      valueText: 'text-slate-900 dark:text-white',
    },
  };

  const styles = toneStyles[tone] || toneStyles.neutral;

  return (
    <div className={`card card-hover p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className={`mt-2 truncate text-2xl font-bold tracking-tight ${styles.valueText}`}>
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${styles.iconWrap}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
