import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsISO8601, Matches, type ValidationError } from 'class-validator';
import { normalizeName, normalizeReference, normalizeText } from './bangla';

/** Flattens class-validator errors, nested ones included, into readable messages. */
export function validationMessages(errors: readonly ValidationError[]): string[] {
  return errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}),
    ...validationMessages(error.children ?? []),
  ]);
}

type TransformInput = { value: unknown };

const onString =
  (transform: (text: string) => unknown) =>
  ({ value }: TransformInput): unknown =>
    typeof value === 'string' ? transform(value) : value;

/** Trims surrounding whitespace and normalises to Unicode NFC, so equal Bengali text is stored equally. */
export const Trim = (): PropertyDecorator => Transform(onString(normalizeText));

/** Trim, with inner runs of whitespace collapsed to one space (names, places). */
export const CleanName = (): PropertyDecorator => Transform(onString(normalizeName));

/** Trims and upper-cases string input (codes). */
export const ToUpperCase = (): PropertyDecorator =>
  Transform(onString((text) => normalizeText(text).toUpperCase()));

/** Trims and lower-cases string input (e-mail addresses). */
export const ToLowerCase = (): PropertyDecorator =>
  Transform(onString((text) => normalizeText(text).toLowerCase()));

/** Reference numbers (NID, khatian, deed): Bangla digits to ASCII, spaces removed, upper case. */
export const NormalizeReference = (): PropertyDecorator => Transform(onString(normalizeReference));

/**
 * Whole numbers typed with Bangla or ASCII digits: "১২৩" and "123" both become 123. Anything that is not a
 * plain run of digits is passed on unchanged, for the validators to reject.
 */
export const ToInteger = (): PropertyDecorator =>
  Transform(
    onString((text) => {
      const digits = normalizeReference(text);
      return /^\d{1,9}$/.test(digits) ? Number(digits) : text;
    }),
  );

/** A real calendar date written as YYYY-MM-DD. */
export const IsCalendarDate = (): PropertyDecorator =>
  applyDecorators(
    Matches(/^\d{4}-\d{2}-\d{2}$/, { message: '$property must be a date in the form YYYY-MM-DD' }),
    IsISO8601({ strict: true }, { message: '$property must be a real calendar date' }),
  );

/** Bangladesh has one time zone and no daylight saving. Legal dates are Dhaka calendar dates. */
export const REGISTRY_TIME_ZONE = 'Asia/Dhaka';

const dhakaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: REGISTRY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Today's date in Bangladesh as YYYY-MM-DD, for comparing with legal dates. Using UTC instead would make
 * "today" the previous day between midnight and 06:00 in Dhaka, and refuse that day's deeds.
 */
export function todayIso(now: Date = new Date()): string {
  const parts = Object.fromEntries(dhakaDate.formatToParts(now).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
