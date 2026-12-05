import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsISO8601, Matches, type ValidationError } from 'class-validator';

/** Flattens class-validator errors, nested ones included, into readable messages. */
export function validationMessages(errors: readonly ValidationError[]): string[] {
  return errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}),
    ...validationMessages(error.children ?? []),
  ]);
}

type TransformInput = { value: unknown };

/** Trims surrounding whitespace from string input. */
export const Trim = (): PropertyDecorator =>
  Transform(({ value }: TransformInput) => (typeof value === 'string' ? value.trim() : value));

/** Trims and upper-cases string input (codes, title numbers). */
export const ToUpperCase = (): PropertyDecorator =>
  Transform(({ value }: TransformInput) => (typeof value === 'string' ? value.trim().toUpperCase() : value));

/** Trims and lower-cases string input (e-mail addresses). */
export const ToLowerCase = (): PropertyDecorator =>
  Transform(({ value }: TransformInput) => (typeof value === 'string' ? value.trim().toLowerCase() : value));

/** A real calendar date written as YYYY-MM-DD. */
export const IsCalendarDate = (): PropertyDecorator =>
  applyDecorators(
    Matches(/^\d{4}-\d{2}-\d{2}$/, { message: '$property must be a date in the form YYYY-MM-DD' }),
    IsISO8601({ strict: true }, { message: '$property must be a real calendar date' }),
  );

/** Today's date (UTC) as YYYY-MM-DD, for comparing with calendar dates. */
export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
