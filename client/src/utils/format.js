export const CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN' },
  { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US' },
  { code: 'EUR', symbol: '€', name: 'Euro', locale: 'en-IE' },
  { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP' },
];

export function getCurrencyMeta(code = 'INR') {
  return CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
}

export function formatMoney(amount, currency = 'INR', options = {}) {
  const meta = getCurrencyMeta(currency);
  const num = Number(amount || 0);
  const safe = Number.isFinite(num) ? num : 0;
  const formatted = new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency: meta.code,
    minimumFractionDigits: options.alwaysDecimals && meta.code !== 'JPY' ? 2 : 0,
    maximumFractionDigits: meta.code === 'JPY' ? 0 : 2,
  }).format(Math.abs(safe));

  if (options.showSign) {
    if (safe > 0) return `+${formatted}`;
    if (safe < 0) return `-${formatted}`;
    return formatted;
  }
  return safe < 0 ? `-${formatted}` : formatted;
}

export function formatCompactMoney(amount, currency = 'INR') {
  const meta = getCurrencyMeta(currency);
  const num = Number(amount || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (meta.code === 'INR') {
    if (abs >= 1e7) return `${sign}${meta.symbol}${(abs / 1e7).toFixed(1)}Cr`;
    if (abs >= 1e5) return `${sign}${meta.symbol}${(abs / 1e5).toFixed(1)}L`;
    if (abs >= 1e3) return `${sign}${meta.symbol}${(abs / 1e3).toFixed(1)}k`;
  } else {
    if (abs >= 1e6) return `${sign}${meta.symbol}${(abs / 1e6).toFixed(1)}M`;
    if (abs >= 1e3) return `${sign}${meta.symbol}${(abs / 1e3).toFixed(1)}k`;
  }
  return `${sign}${meta.symbol}${Math.round(abs)}`;
}
