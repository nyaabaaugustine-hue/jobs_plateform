/**
 * Shared display formatters.
 *
 * All user-facing numbers, currency, percentages and dates in dashboards
 * should come from here so locale and period are consistent across roles.
 */

const LOCALE = 'en-GH';
const DEFAULT_CURRENCY = 'GHS';

export function formatNumber(
  value: number,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(LOCALE, options).format(value);
}

export function formatCompactNumber(value: number): string {
  return formatNumber(value, { notation: 'compact', maximumFractionDigits: 1 });
}

export function formatCurrency(
  value: number,
  options: { currency?: string; maximumFractionDigits?: number } = {},
): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: options.currency ?? DEFAULT_CURRENCY,
    maximumFractionDigits: options.maximumFractionDigits ?? 0,
  }).format(value);
}

/** Salary amounts always state their period so "GH₵4,000" is never ambiguous. */
export function formatSalary(
  value: number,
  period: 'year' | 'month' | 'day' | 'hour' = 'year',
): string {
  return `${formatCurrency(value)} / ${period}`;
}

export function formatPercent(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'percent',
    maximumFractionDigits,
  }).format(value / 100);
}

export function formatDate(
  value: string | number | Date,
  options: Intl.DateTimeFormatOptions = {},
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(LOCALE, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(date);
}

export function formatTime(value: string | number | Date = new Date()): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(LOCALE, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateTime(value: string | number | Date): string {
  return formatDate(value, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Absolute value used for `title` tooltips on relative dates. */
export function absoluteDate(value: string | number | Date): string {
  return formatDateTime(value);
}

/**
 * Short relative label. Pass a stable `now` in client components to avoid a
 * server/client hydration mismatch (see `RelativeDate` in shared components).
 */
export function formatRelativeDate(
  value: string | number | Date,
  now: Date = new Date(),
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  const diffMs = now.getTime() - date.getTime();
  const future = diffMs < 0;
  const absMs = Math.abs(diffMs);
  const minutes = Math.round(absMs / 60_000);
  const hours = Math.round(absMs / 3_600_000);
  const days = Math.round(absMs / 86_400_000);

  const suffix = future ? 'from now' : 'ago';

  if (absMs < 60_000) return future ? 'in a moment' : 'just now';
  if (minutes < 60) return `${minutes} min ${suffix}`;
  if (hours < 24) return `${hours} hr ${suffix}`;
  if (days === 1) return future ? 'tomorrow' : 'yesterday';
  if (days < 7) return `${days} days ${suffix}`;
  if (days < 30) return `${Math.round(days / 7)} wk ${suffix}`;
  if (days < 365) return `${Math.round(days / 30)} mo ${suffix}`;
  return formatDate(date, { month: 'short', year: 'numeric' });
}
