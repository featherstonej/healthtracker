export const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const MONTH_FULL_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Parses an ISO LocalDateTime ("YYYY-MM-DDTHH:mm:ss" or "YYYY-MM-DDTHH:mm")
 * as local wall-clock time without UTC timezone shifting.
 */
export function parseLocalDateTime(iso: string): Date {
  const [datePart = '', timePart = '00:00:00'] = iso.split('T');
  const [yearStr, monthStr, dayStr] = datePart.split('-');
  const [hourStr = '0', minuteStr = '0', secondStr = '0'] = timePart.split(':');

  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  const second = Number(secondStr.split('.')[0] ?? '0');

  if (!year || !month || !day) {
    return new Date(iso);
  }
  return new Date(year, month - 1, day, hour, minute, second);
}

/**
 * Formats an ISO LocalDateTime into e.g. "Dec 20, 2026 • 8:30 AM".
 */
export function formatReadingDateTime(iso: string): string {
  const date = parseLocalDateTime(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  const dateStr = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);

  const timeStr = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  return `${dateStr} • ${timeStr}`;
}

/**
 * Formats an ISO LocalDate ("YYYY-MM-DD") safely without timezone shift.
 */
export function formatDateOnly(isoDate: string | null): string {
  if (!isoDate) return 'Not set';
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!year || !month || !day) return isoDate;

  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/**
 * Returns value formatted for `<input type="datetime-local">` ("YYYY-MM-DDTHH:mm").
 * Defaults to the current local date/time when `iso` is omitted.
 */
export function toDateTimeLocalInput(iso?: string | null): string {
  if (iso && iso.length >= 16) {
    return iso.slice(0, 16);
  }
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}T${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

/**
 * Converts `<input type="datetime-local">` ("YYYY-MM-DDTHH:mm")
 * into backend ISO LocalDateTime ("YYYY-MM-DDTHH:mm:ss").
 */
export function toIsoLocalDateTime(dateTimeLocal: string): string {
  const trimmed = dateTimeLocal.trim();
  if (trimmed.length === 16) {
    return `${trimmed}:00`;
  }
  return trimmed;
}

export function getMonthShortName(month: number): string {
  return MONTH_SHORT_NAMES[month - 1] ?? `M${month}`;
}

export function getMonthFullName(month: number): string {
  return MONTH_FULL_NAMES[month - 1] ?? `Month ${month}`;
}

export function formatAvg(value: number | null, digits = 1): string {
  if (value === null || Number.isNaN(value)) return '—';
  return value.toFixed(digits);
}
