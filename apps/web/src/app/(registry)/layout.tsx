import type { ReactNode } from 'react';
import { Footer } from '@/components/footer';
import { Header } from '@/components/header';
import { requireMe } from '@/lib/server-api';

/**
 * Chrome for signed-in pages. Pages still call requireMe() or apiGet() themselves: a layout is not
 * re-rendered on every navigation, so it cannot be the only check, and the API enforces roles anyway.
 */
export default async function RegistryLayout({ children }: { children: ReactNode }) {
  const me = await requireMe();
  return (
    <div className="flex min-h-screen flex-col">
      <Header me={me} />
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
      <Footer />
    </div>
  );
}
