import Link from 'next/link';
import { getI18n } from '@/lib/i18n/server';

export async function Footer() {
  const { t } = await getI18n();
  return (
    <footer className="border-t border-stone-200 bg-white/60 print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-4 px-4 py-6 text-xs text-stone-500 sm:px-6">
        <p className="max-w-3xl leading-relaxed">
          <strong className="font-semibold text-stone-700">{t.common.legalNoticeTitle}</strong>
          {t.common.legalNotice}
        </p>
        <nav aria-label={t.nav.footer} className="flex gap-4">
          <Link href="/verify" className="hover:text-stone-900">
            {t.common.verifyDocument}
          </Link>
          <a href="/api/docs" className="hover:text-stone-900">
            {t.common.apiReference}
          </a>
        </nav>
      </div>
    </footer>
  );
}
