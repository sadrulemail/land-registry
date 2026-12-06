import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { createFormatter } from '../format';
import { dictionaries } from './dictionaries';
import { DEFAULT_LOCALE, type Locale, LOCALE_COOKIE, isLocale } from './locale';

/** The reader's language, from the cookie the language switcher sets; Bangla until they choose. */
export const getLocale = cache(async (): Promise<Locale> => {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
});

/** Text and formatters in the reader's language, for Server Components. Cached per request. */
export const getI18n = cache(async () => {
  const locale = await getLocale();
  return { locale, t: dictionaries[locale], f: createFormatter(locale) };
});
