'use client';

import { Languages } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { useI18n } from '@/lib/i18n/client';
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, htmlLang } from '@/lib/i18n/locale';
import { cx } from './ui';

/**
 * Switches between Bangla and English. The choice is a cookie the server reads, so pages render in the
 * chosen language from the first byte, with no flash of the other one; a refresh re-renders them.
 */
export function LanguageSwitcher({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const other = locale === 'bn' ? 'en' : 'bn';

  function switchLanguage() {
    const secure = window.location.protocol === 'https:' ? '; secure' : '';
    document.cookie = `${LOCALE_COOKIE}=${other}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax${secure}`;
    startTransition(() => router.refresh());
  }

  return (
    <button
      type="button"
      onClick={switchLanguage}
      disabled={pending}
      title={t.common.switchLanguage}
      aria-label={t.common.switchLanguage}
      className={cx(
        'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm disabled:opacity-60',
        tone === 'dark'
          ? 'text-brand-100 hover:bg-white/10 hover:text-white'
          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900',
      )}
    >
      <Languages className="h-4 w-4" aria-hidden />
      <span lang={htmlLang(other)} aria-hidden>
        {t.common.otherLanguage}
      </span>
    </button>
  );
}
