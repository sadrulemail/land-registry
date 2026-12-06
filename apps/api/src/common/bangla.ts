// Text handling for Bangladeshi input. People type numbers in Bangla digits (০-৯) as often as in ASCII, and
// the same Bengali letter can arrive in more than one Unicode form (য় as U+09DF or as য + nukta). Everything
// is normalised before it is validated, stored, compared or hashed.

const BANGLA_ZERO = 0x09e6;
const BANGLA_DIGIT = /[০-৯]/g;

/** Replaces Bangla digits with ASCII ones: "১২৩/৪" → "123/4". Other characters are kept. */
export function toAsciiDigits(text: string): string {
  return text.replace(BANGLA_DIGIT, (digit) => String(digit.charCodeAt(0) - BANGLA_ZERO));
}

/** Unicode NFC, trimmed. NFC is the form the web uses, and makes equal Bengali text compare equal. */
export function normalizeText(text: string): string {
  return text.normalize('NFC').trim();
}

/** normalizeText, with runs of whitespace collapsed to one space (names, places). */
export function normalizeName(text: string): string {
  return normalizeText(text).replace(/\s+/gu, ' ');
}

/** For reference numbers: Bangla digits to ASCII, whitespace removed, letters upper-cased. */
export function normalizeReference(text: string): string {
  return toAsciiDigits(text.normalize('NFC')).replace(/\s+/gu, '').toUpperCase();
}
