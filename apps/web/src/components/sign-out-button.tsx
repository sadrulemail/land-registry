'use client';

import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { api } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n/client';

export function SignOutButton() {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function signOut() {
    startTransition(async () => {
      try {
        await api('/auth/logout', { method: 'POST' });
      } catch {
        // Signing out only clears the cookie; if the request fails, the next sign-in replaces it anyway.
      }
      router.replace('/login');
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      aria-label={t.common.signOut}
      className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm text-brand-100 hover:bg-white/10 hover:text-white disabled:opacity-60"
    >
      <LogOut className="h-4 w-4" aria-hidden />
      <span className="hidden sm:inline" aria-hidden>
        {t.common.signOut}
      </span>
    </button>
  );
}
