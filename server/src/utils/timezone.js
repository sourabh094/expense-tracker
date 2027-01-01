export const TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET = '+05:30';

export function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

export function isValidMonthString(monthStr) {
  if (typeof monthStr !== 'string' || !/^\d{4}-\d{2}$/.test(monthStr)) {
    return false;
  }
  const [, m] = monthStr.split('-').map(Number);
  return m >= 1 && m <= 12;
}

export function isValidTimeString(timeStr) {
  if (typeof timeStr !== 'string' || !/^\d{2}:\d{2}$/.test(timeStr)) {
    return false;
  }
  const [h, m] = timeStr.split(':').map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export function getISTDateString(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

export function getISTTimeString(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const formatted = formatter.format(date);
  return formatted.startsWith('24:') ? `00:${formatted.slice(3)}` : formatted;
}

export function getISTMonthString(date = new Date()) {
  return getISTDateString(date).slice(0, 7);
}

export function formatISTDisplayDate(dateStr) {
  if (!isValidDateString(dateStr)) return dateStr;
  const date = new Date(`${dateStr}T12:00:00.000${IST_OFFSET}`);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getISTDayBounds(dateStr) {
  if (!isValidDateString(dateStr)) {
    throw new Error(`Invalid date format "${dateStr}". Expected YYYY-MM-DD.`);
  }
  return {
    start: new Date(`${dateStr}T00:00:00.000${IST_OFFSET}`),
    end: new Date(`${dateStr}T23:59:59.999${IST_OFFSET}`),
  };
}

export function parseISTDateTime(dateStr, timeStr = '00:00') {
  if (!isValidDateString(dateStr)) {
    throw new Error('Invalid date. Please use YYYY-MM-DD format.');
  }
  const normalizedTime = timeStr && timeStr.length >= 5 ? timeStr.slice(0, 5) : '00:00';
  if (!isValidTimeString(normalizedTime)) {
    throw new Error('Invalid time. Please use HH:mm (24-hour) format.');
  }
  const parsed = new Date(`${dateStr}T${normalizedTime}:00.000${IST_OFFSET}`);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid date or time value.');
  }
  return parsed;
}

export function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getISTWeekBounds(dateStr) {
  const baseDateStr = isValidDateString(dateStr) ? dateStr : getISTDateString();
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = dt.getUTCDay(); // 0 = Sunday, 1 = Monday, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const startDate = addDays(baseDateStr, diffToMonday);
  const endDate = addDays(startDate, 6);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(startDate, i));

  return {
    startDate,
    endDate,
    dates,
    start: getISTDayBounds(startDate).start,
    end: getISTDayBounds(endDate).end,
  };
}

export function getISTMonthBounds(monthStr) {
  const baseMonthStr = isValidMonthString(monthStr) ? monthStr : getISTMonthString();
  const [y, m] = baseMonthStr.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const startDate = `${baseMonthStr}-01`;
  const endDate = `${baseMonthStr}-${String(daysInMonth).padStart(2, '0')}`;
  const dates = Array.from(
    { length: daysInMonth },
    (_, i) => `${baseMonthStr}-${String(i + 1).padStart(2, '0')}`
  );

  return {
    month: baseMonthStr,
    startDate,
    endDate,
    daysInMonth,
    dates,
    start: getISTDayBounds(startDate).start,
    end: getISTDayBounds(endDate).end,
  };
}

export function getRecentMonthKeys(endMonthStr, count = 6) {
  const [y, m] = endMonthStr.split('-').map(Number);
  const keys = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(y, m - 1 - i, 1));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    keys.push(`${yy}-${mm}`);
  }
  return keys;
}

export function getMonthLabel(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 15));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    month: 'short',
    year: '2-digit',
  }).format(dt);
}

export function getShortDayLabel(dateStr) {
  const date = new Date(`${dateStr}T12:00:00.000${IST_OFFSET}`);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: TIMEZONE,
    weekday: 'short',
  }).format(date);
}
