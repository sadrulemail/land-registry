// The languages the registry is shown in. Bangla first: the register, the deeds and most users are Bangla.

export type Locale = 'bn' | 'en';

export const LOCALES: readonly Locale[] = ['bn', 'en'];

export const DEFAULT_LOCALE: Locale = 'bn';

/** Cookie holding the chosen language. Not sensitive, so readable by the page that switches it. */
export const LOCALE_COOKIE = 'lr_lang';

/** One year, in seconds. */
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is Locale {
  return value === 'bn' || value === 'en';
}

/** The BCP 47 tag for the page's `lang` attribute, so screen readers and fonts pick the right language. */
export function htmlLang(locale: Locale): string {
  return locale === 'bn' ? 'bn-BD' : 'en-GB';
}
