// Display formatting. Every function is pure and timezone-stable (UTC), so server and client render alike.

const LOCALE = 'en-GB';

const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});
const integerFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const areaFormat = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** A calendar date ("2021-06-30") or timestamp as "30 Jun 2021". */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
  return Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date);
}

/** Today's UTC calendar date as YYYY-MM-DD, the API's date format and the latest legal date it accepts. */
export function isoDate(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** A timestamp as "5 Dec 2026, 08:06 UTC". */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : `${dateTimeFormat.format(date)} UTC`;
}

/** Shortens a hash or address for display: "0x5fbd…0aa3". */
export function shortHash(value: string | null | undefined, keep = 4): string {
  if (!value) return '—';
  const prefix = value.startsWith('0x') ? 2 : 0;
  if (value.length <= prefix + keep * 2 + 1) return value;
  return `${value.slice(0, prefix + keep)}…${value.slice(-keep)}`;
}

/** Square metres, with hectares added from one hectare up: "48,500 m² (4.85 ha)". */
export function formatArea(squareMetres: number): string {
  const base = `${areaFormat.format(squareMetres)} m²`;
  return squareMetres >= 10_000 ? `${base} (${areaFormat.format(squareMetres / 10_000)} ha)` : base;
}

export function formatMoney(amount: number | null, currency: string | null): string {
  if (amount === null || !currency) return '—';
  try {
    return new Intl.NumberFormat(LOCALE, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${integerFormat.format(amount)} ${currency}`;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatCount(value: number): string {
  return integerFormat.format(value);
}

/** "COURT_ORDER" → "Court order". */
export function humanize(code: string): string {
  const words = code.toLowerCase().split('_').filter(Boolean).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${formatCount(count)} ${count === 1 ? singular : pluralForm}`;
}
