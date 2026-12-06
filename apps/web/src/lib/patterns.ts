// HTML `pattern` attributes for Bangladeshi references, mirroring the API's validators so a mistake is
// caught before the form is sent. The API stays the authority: it normalises the input (Bangla digits to
// ASCII, spaces removed, upper case) and checks it again.
//
// Browsers compile `pattern` with the `v` flag, under which "(", ")", "[", "]", "{", "}", "/", "-", "\" and
// "|" must be escaped inside a character class. A pattern that fails to compile is silently ignored, so
// patterns.test.ts compiles each one with that flag.

import type { PartyIdType } from './types';

/** A digit in either script. */
const D = '[0-9০-৯]';
/** A digit in either script, or a Latin letter. */
const DL = '[0-9০-৯A-Za-z]';

/** Dag and khatian numbers: up to four parts of 1–12 digits or letters, split by "/" or "-" ("1234/5"). */
export const LAND_RECORD_PATTERN = `${DL}{1,12}([\\/\\-]${DL}{1,12}){0,3}`;

/** An upazila's English name, as the land office spells it ("Savar", "Cox's Bazar Sadar"). */
export const UPAZILA_PATTERN = "[A-Za-z][A-Za-z .'\\-]{1,47}";

/** Case, receipt and order numbers from land offices and courts ("123/2024", "Misc.45(2023)"). */
export const OFFICE_REFERENCE_PATTERN = `${DL}[0-9০-৯A-Za-z\\/.\\(\\)\\-]{0,63}`;

/** A registered deed's number ("4521", "4521/2024"). */
export const INSTRUMENT_NUMBER_PATTERN = `${DL}[0-9০-৯A-Za-z\\/.\\-]{0,39}`;

/** A year in either script. */
export const YEAR_PATTERN = `${D}{4}`;

/** Identity numbers by type; spaces are not accepted, so the hint asks for the number as one run. */
export const ID_NUMBER_PATTERNS: Readonly<Record<PartyIdType, string>> = {
  /** 10 digits (smart card), 13 (older card) or 17 (13 with the birth year). */
  NID: `${D}{10}|${D}{13}|${D}{17}`,
  BIRTH_REGISTRATION: `${D}{17}`,
  /** Nine characters: one or two letters, then digits. */
  PASSPORT: '(?=[A-Za-z0-9]{9}$)[A-Za-z]{1,2}[0-9]{7,8}',
  COMPANY_REGISTRATION: `${DL}[0-9০-৯A-Za-z\\/.\\-]{1,39}`,
  OTHER: `${DL}[0-9০-৯A-Za-z\\/.\\-]{2,39}`,
};

/** e-TIN: 12 digits. */
export const TIN_PATTERN = `${D}{12}`;

/**
 * A Bangladeshi mobile number as people write it: "01711-000000", "+880 1711 000000", in either script.
 * Only the characters and length are checked here; the API checks the operator prefix and the digit count.
 */
export const MOBILE_PATTERN = '\\+?[0-9০-৯][0-9০-৯ \\-]{9,17}';

/** Three-letter ISO 4217 currency code. */
export const CURRENCY_PATTERN = '[A-Za-z]{3}';
