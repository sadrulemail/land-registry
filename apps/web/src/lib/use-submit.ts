'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { errorMessage } from './client-api';
import { useI18n } from './i18n/client';

/**
 * Runs a write against the API from a Client Component. While it runs, `pending` is true. Afterwards it
 * goes to the path the action returns, or re-renders the current page's Server Components, so the page
 * shows what the registry now holds. Failures become a readable `error`, in the reader's language.
 */
export function useSubmit() {
  const router = useRouter();
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit(action: () => Promise<string | void>) {
    setError(null);
    startTransition(async () => {
      try {
        const next = await action();
        if (next) router.push(next);
        else router.refresh();
      } catch (caught) {
        setError(errorMessage(caught, t));
      }
    });
  }

  return { pending, error, setError, submit };
}
