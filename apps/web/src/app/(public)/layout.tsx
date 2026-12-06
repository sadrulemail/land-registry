import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from '@/components/brand';
import { Footer } from '@/components/footer';
import { LanguageSwitcher } from '@/components/language-switcher';
import { getI18n } from '@/lib/i18n/server';

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-brand-950">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Brand />
          <nav aria-label={t.nav.public} className="flex items-center gap-1 text-sm">
            <Link
              href="/verify"
              className="hidden rounded-md px-3 py-1.5 text-brand-100 hover:bg-white/10 hover:text-white sm:inline-flex"
            >
              {t.common.verifyDocument}
            </Link>
            <Link
              href="/login"
              className="rounded-md px-3 py-1.5 text-brand-100 hover:bg-white/10 hover:text-white"
            >
              {t.common.signIn}
            </Link>
            <LanguageSwitcher tone="dark" />
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:py-16">
        {children}
      </main>
      <Footer />
    </div>
  );
}
