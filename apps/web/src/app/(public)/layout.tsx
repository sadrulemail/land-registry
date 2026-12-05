import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from '@/components/brand';
import { Footer } from '@/components/footer';

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-brand-950">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Brand />
          <nav aria-label="Public" className="flex items-center gap-1 text-sm">
            <Link
              href="/verify"
              className="rounded-md px-3 py-1.5 text-brand-100 hover:bg-white/10 hover:text-white"
            >
              Verify a document
            </Link>
            <Link
              href="/login"
              className="rounded-md px-3 py-1.5 text-brand-100 hover:bg-white/10 hover:text-white"
            >
              Sign in
            </Link>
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
