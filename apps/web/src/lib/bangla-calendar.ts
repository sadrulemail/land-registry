// The Bangla calendar (বঙ্গাব্দ) as Bangladesh has used it since its 2019 revision. Land records and deeds
// often carry Bangla dates, so legal dates are shown in both calendars.
//
// The year starts on 14 April (Pohela Boishakh). Boishakh to Ashwin have 31 days; Kartik to Magh and
// Chaitra have 30; Falgun has 29, or 30 when the Gregorian year it falls in is a leap year. The revision
// keeps national days on fixed Bangla dates: 21 February is 8 Falgun, 26 March 12 Chaitra and
// 16 December 1 Poush.

export interface BanglaDate {
  day: number;
  /** 0 = Boishakh … 11 = Chaitra. */
  month: number;
  year: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function monthLengths(falgunYear: number): number[] {
  return [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, isLeapYear(falgunYear) ? 30 : 29, 30];
}

/** The Bangla date of a Gregorian calendar date ("2026-12-06" → 21 Ogrohayon 1433), or null if invalid. */
export function toBanglaDate(isoDate: string): BanglaDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(year, month - 1, day);
  const check = new Date(time);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }

  // The Bangla year that contains this date began on the latest 14 April on or before it.
  const startYear = time >= Date.UTC(year, 3, 14) ? year : year - 1;
  let remaining = Math.round((time - Date.UTC(startYear, 3, 14)) / DAY_MS);
  const lengths = monthLengths(startYear + 1);
  let banglaMonth = 0;
  while (remaining >= lengths[banglaMonth]) {
    remaining -= lengths[banglaMonth];
    banglaMonth += 1;
  }
  return { day: remaining + 1, month: banglaMonth, year: startYear - 593 };
}
