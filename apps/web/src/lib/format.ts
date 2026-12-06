// Display formatting in Bangla and English. Every function is pure and gives the same text on the server
// and in any browser: digits are converted and month names looked up here rather than left to each
// browser's locale data, which differs between versions and would break hydration.
//
// Times are shown in Bangladesh time (Asia/Dhaka, UTC+6, no daylight saving). Calendar dates from deeds
// and the register ("2021-06-30") are shown as written, never shifted across time zones.

import { toBanglaDate } from './bangla-calendar';
import type { Locale } from './i18n/locale';

export const REGISTRY_TIME_ZONE = 'Asia/Dhaka';

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

/** "2026" → "২০২৬". Other characters are kept. */
export function toBanglaDigits(text: string): string {
  return text.replace(/[0-9]/g, (digit) => BANGLA_DIGITS[Number(digit)]);
}

/** Digits in the reader's script: Bangla digits in Bangla, ASCII in English. */
export function localDigits(text: string, locale: Locale): string {
  return locale === 'bn' ? toBanglaDigits(text) : text;
}

/** "২০২৬" → "2026", for numbers typed on a Bangla keyboard. Other characters are kept. */
export function toAsciiDigits(text: string): string {
  return text.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));
}

/**
 * A non-negative number as people type it: in either script, with thousand or lakh commas
 * ("১২,৫০০.৫০", "12,500.50"). Null when it is not one. Number inputs refuse Bangla digits, so forms
 * take text and parse it here.
 */
export function parseLocalNumber(text: string): number | null {
  const plain = toAsciiDigits(text).replace(/[,\s]/g, '');
  if (!/^\d+(?:\.\d+)?$/.test(plain)) return null;
  const value = Number(plain);
  return Number.isFinite(value) ? value : null;
}

/** HTML `pattern` for such numbers; written for the `v` flag browsers use, so `-` and `/` are escaped. */
export const LOCAL_NUMBER_PATTERN = '[0-9০-৯,\\s]+(\\.[0-9০-৯]+)?';
/** HTML `pattern` for whole numbers in either script. */
export const LOCAL_INTEGER_PATTERN = '[0-9০-৯]+';

const GREGORIAN_MONTHS: Readonly<Record<Locale, readonly string[]>> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  bn: [
    'জানুয়ারি',
    'ফেব্রুয়ারি',
    'মার্চ',
    'এপ্রিল',
    'মে',
    'জুন',
    'জুলাই',
    'আগস্ট',
    'সেপ্টেম্বর',
    'অক্টোবর',
    'নভেম্বর',
    'ডিসেম্বর',
  ],
};

const BANGLA_MONTHS: Readonly<Record<Locale, readonly string[]>> = {
  en: [
    'Boishakh',
    'Joishtho',
    'Asharh',
    'Shrabon',
    'Bhadro',
    'Ashwin',
    'Kartik',
    'Ogrohayon',
    'Poush',
    'Magh',
    'Falgun',
    'Choitro',
  ],
  bn: [
    'বৈশাখ',
    'জ্যৈষ্ঠ',
    'আষাঢ়',
    'শ্রাবণ',
    'ভাদ্র',
    'আশ্বিন',
    'কার্তিক',
    'অগ্রহায়ণ',
    'পৌষ',
    'মাঘ',
    'ফাল্গুন',
    'চৈত্র',
  ],
};

/* ── Numbers ─────────────────────────────────────────────────────────────────────────────────────────── */

// Bangladesh groups digits in lakhs and crores (38,50,000), as India does; en-IN gives that grouping.
const numberFormats = new Map<number, Intl.NumberFormat>();

function grouped(value: number, maxFractionDigits: number): string {
  let format = numberFormats.get(maxFractionDigits);
  if (!format) {
    format = new Intl.NumberFormat('en-IN', { maximumFractionDigits: maxFractionDigits });
    numberFormats.set(maxFractionDigits, format);
  }
  return format.format(value);
}

/** 3850000 → "38,50,000" or "৩৮,৫০,০০০". */
export function formatNumber(value: number, locale: Locale, maxFractionDigits = 2): string {
  return localDigits(grouped(value, maxFractionDigits), locale);
}

export function formatCount(value: number, locale: Locale): string {
  return formatNumber(value, locale, 0);
}

/** Taka as "৳38,50,000"; other currencies by their ISO code. */
export function formatMoney(amount: number | null, currency: string | null, locale: Locale): string {
  if (amount === null || !currency) return '—';
  const number = formatNumber(amount, locale, 2);
  return currency === 'BDT' ? `৳${number}` : `${currency} ${number}`;
}

export function formatBytes(bytes: number, locale: Locale): string {
  if (bytes < 1024) return `${formatCount(bytes, locale)} B`;
  if (bytes < 1024 * 1024) return `${localDigits((bytes / 1024).toFixed(1), locale)} KB`;
  return `${localDigits((bytes / (1024 * 1024)).toFixed(1), locale)} MB`;
}

const AREA_WORDS = {
  en: { decimal: 'decimal', decimals: 'decimals', sqFt: 'sq ft', acre: 'acre', acres: 'acres' },
  bn: { decimal: 'শতাংশ', decimals: 'শতাংশ', sqFt: 'বর্গফুট', acre: 'একর', acres: 'একর' },
} as const;

/**
 * An area held in decimals (শতাংশ), with the unit people picture best alongside it: square feet for
 * small plots, acres from one acre up. "5 decimals (2,178 sq ft)", "১৫০ শতাংশ (১.৫ একর)".
 */
export function formatArea(decimals: number, locale: Locale): string {
  const words = AREA_WORDS[locale];
  const base = `${formatNumber(decimals, locale, 4)} ${decimals === 1 ? words.decimal : words.decimals}`;
  if (decimals >= 100) {
    const acres = decimals / 100;
    return `${base} (${formatNumber(acres, locale, 2)} ${acres === 1 ? words.acre : words.acres})`;
  }
  return `${base} (${formatNumber(decimals * 435.6, locale, 0)} ${words.sqFt})`;
}

/** Fiscal years run July to June and are named by their first year: 2025 → "2025-26". */
export function fiscalYearLabel(startYear: number, locale: Locale): string {
  return localDigits(`${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`, locale);
}

/* ── Dates ───────────────────────────────────────────────────────────────────────────────────────────── */

const dhakaFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: REGISTRY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function dhakaParts(date: Date): DateParts {
  const parts = Object.fromEntries(dhakaFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A calendar date as written, or a timestamp's date in Bangladesh; null when missing or invalid. */
function dateParts(value: string | null | undefined): DateParts | null {
  if (!value) return null;
  const calendar = CALENDAR_DATE.exec(value);
  if (calendar) {
    const [year, month, day] = [Number(calendar[1]), Number(calendar[2]), Number(calendar[3])];
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
    return { year, month, day, hour: 0, minute: 0 };
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : dhakaParts(date);
}

const pad = (value: number): string => String(value).padStart(2, '0');

/** Today's date in Bangladesh as YYYY-MM-DD: the API's date format and the latest legal date it accepts. */
export function isoDate(now: Date = new Date()): string {
  const parts = dhakaParts(now);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

/** "30 Jun 2021" or "৩০ জুন ২০২১". */
export function formatDate(value: string | null | undefined, locale: Locale): string {
  const parts = dateParts(value);
  if (!parts) return '—';
  return localDigits(`${parts.day} ${GREGORIAN_MONTHS[locale][parts.month - 1]} ${parts.year}`, locale);
}

/** A timestamp in Bangladesh time: "5 Dec 2026, 14:06 (UTC+6)" or "৫ ডিসেম্বর ২০২৬, ১৪:০৬ (বাংলাদেশ সময়)". */
export function formatDateTime(value: string | null | undefined, locale: Locale): string {
  if (!value || CALENDAR_DATE.test(value)) return formatDate(value, locale);
  const parts = dateParts(value);
  if (!parts) return '—';
  const zone = locale === 'bn' ? 'বাংলাদেশ সময়' : 'UTC+6';
  const text = `${parts.day} ${GREGORIAN_MONTHS[locale][parts.month - 1]} ${parts.year}, ${pad(parts.hour)}:${pad(parts.minute)}`;
  return `${localDigits(text, locale)} (${zone})`;
}

/** The same day in the Bangla calendar: "16 Asharh 1428 BS" or "১৬ আষাঢ় ১৪২৮ বঙ্গাব্দ". */
export function formatBanglaDate(value: string | null | undefined, locale: Locale): string {
  const parts = dateParts(value);
  if (!parts) return '—';
  const bangla = toBanglaDate(`${parts.year}-${pad(parts.month)}-${pad(parts.day)}`);
  if (!bangla) return '—';
  const era = locale === 'bn' ? 'বঙ্গাব্দ' : 'BS';
  return localDigits(`${bangla.day} ${BANGLA_MONTHS[locale][bangla.month]} ${bangla.year} ${era}`, locale);
}

/* ── Identifiers ─────────────────────────────────────────────────────────────────────────────────────── */

/** Shortens a hash or address for display: "0x5fbd…0aa3". Hashes stay in ASCII digits. */
export function shortHash(value: string | null | undefined, keep = 4): string {
  if (!value) return '—';
  const prefix = value.startsWith('0x') ? 2 : 0;
  if (value.length <= prefix + keep * 2 + 1) return value;
  return `${value.slice(0, prefix + keep)}…${value.slice(-keep)}`;
}

/** "COURT_ORDER" → "Court order". A fallback for codes the dictionaries do not name. */
export function humanize(code: string): string {
  const words = code.toLowerCase().split('_').filter(Boolean).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/* ── Bound to a language ─────────────────────────────────────────────────────────────────────────────── */

/** The formatters above with the language filled in, as pages use them. */
export function createFormatter(locale: Locale) {
  return {
    locale,
    digits: (text: string | number | null | undefined) =>
      text === null || text === undefined || text === '' ? '—' : localDigits(String(text), locale),
    number: (value: number, maxFractionDigits?: number) => formatNumber(value, locale, maxFractionDigits),
    count: (value: number) => formatCount(value, locale),
    money: (amount: number | null, currency: string | null) => formatMoney(amount, currency, locale),
    bytes: (bytes: number) => formatBytes(bytes, locale),
    area: (decimals: number) => formatArea(decimals, locale),
    fiscalYear: (startYear: number) => fiscalYearLabel(startYear, locale),
    date: (value: string | null | undefined) => formatDate(value, locale),
    dateTime: (value: string | null | undefined) => formatDateTime(value, locale),
    banglaDate: (value: string | null | undefined) => formatBanglaDate(value, locale),
  };
}

export type Formatter = ReturnType<typeof createFormatter>;
