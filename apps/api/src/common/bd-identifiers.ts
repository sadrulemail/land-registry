import { toAsciiDigits } from './bangla';

// Formats of Bangladeshi identifiers. Each check runs on input already normalised by normalizeReference
// (Bangla digits to ASCII, no spaces, upper case), so "১৯৯০ ১২৩ ৪৫৬৭" and "19901234567" are the same NID.

/** National ID: 10 digits (smart card), 13 digits (older laminated card) or 17 digits (13 with the birth year). */
export const NID = /^(?:\d{10}|\d{13}|\d{17})$/;
/** Online birth registration number: 17 digits. */
export const BIRTH_REGISTRATION = /^\d{17}$/;
/** Passport number: nine characters, one or two letters then digits (e.g. A01234567, BX0123456). */
export const PASSPORT = /^(?=[A-Z0-9]{9}$)[A-Z]{1,2}\d{7,8}$/;
/** Company or society registration number as issued by RJSC and similar registrars. */
export const COMPANY_REGISTRATION = /^[A-Z0-9][A-Z0-9/.-]{1,39}$/;
/** Any other identity reference, kept as written. */
export const OTHER_IDENTIFIER = /^[A-Z0-9][A-Z0-9/.-]{2,39}$/;
/** Electronic Taxpayer Identification Number (e-TIN): 12 digits. */
export const TIN = /^\d{12}$/;

/** Khatian (record of rights) and dag (plot) numbers: digits or letters, optionally split by "/" or "-". */
export const LAND_RECORD_NUMBER = /^[0-9A-Z]{1,12}(?:[/-][0-9A-Z]{1,12}){0,3}$/;

/** An upazila's official English name, e.g. "Savar" or "Cox's Bazar Sadar". */
export const UPAZILA_NAME = /^[A-Za-z][A-Za-z .'-]{1,47}$/;

/** Formats by identity type; the keys match PartyIdType in parties/party.entity.ts. */
const ID_FORMATS: Readonly<Record<string, RegExp>> = {
  NID: NID,
  BIRTH_REGISTRATION: BIRTH_REGISTRATION,
  PASSPORT: PASSPORT,
  COMPANY_REGISTRATION: COMPANY_REGISTRATION,
  OTHER: OTHER_IDENTIFIER,
};

/** Whether a normalised identity number has the format its type requires. Unknown types are invalid. */
export function isValidIdNumber(type: string, normalized: string): boolean {
  return ID_FORMATS[type]?.test(normalized) ?? false;
}

/**
 * A Bangladeshi mobile number in E.164 form (+8801XXXXXXXXX), or null if the input is not one. Accepts
 * "01711-000000", "+880 1711 000000", "8801711000000" and Bangla digits. Operator prefixes run 013 to 019.
 */
export function normalizeBdMobile(input: string): string | null {
  const digits = toAsciiDigits(input).replace(/[\s()-]/g, '');
  const match = /^(?:\+?88)?(01[3-9]\d{8})$/.exec(digits);
  return match ? `+88${match[1]}` : null;
}

/** Shows only the last four characters of an identity number: "••••••4567". */
export function maskIdentifier(value: string): string {
  const visible = value.slice(-4);
  return `${'•'.repeat(Math.max(value.length - 4, 2))}${visible}`;
}
