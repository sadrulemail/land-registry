'use client';

import { type ReactNode, createContext, use, useMemo } from 'react';
import { createFormatter } from '../format';
import { dictionaries } from './dictionaries';
import { DEFAULT_LOCALE, type Locale } from './locale';

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/**
 * Gives Client Components the reader's language. Only the locale crosses from the server: the
 * dictionaries hold functions, which cannot be serialised, so each side imports them itself.
 */
export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

/** Text and formatters in the reader's language, for Client Components. */
export function useI18n() {
  const locale = use(LocaleContext);
  return useMemo(() => ({ locale, t: dictionaries[locale], f: createFormatter(locale) }), [locale]);
}
