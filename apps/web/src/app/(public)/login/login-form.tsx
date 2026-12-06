'use client';

import { LogIn } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState, useTransition } from 'react';
import { Button, Field, FormError, Input } from '@/components/ui';
import { api, errorMessage } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n/client';
import type { Role, Session } from '@/lib/types';

export interface DemoAccount {
  email: string;
  name: string;
  role: Role;
}

export function LoginForm({ next, demoAccounts }: { next: string; demoAccounts: DemoAccount[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        await api<Session>('/auth/login', { json: { email, password } });
        router.replace(next);
        router.refresh();
      } catch (caught) {
        setError(errorMessage(caught, t));
      }
    });
  }

  return (
    <>
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label={t.login.email} htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="username"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Field label={t.login.password} htmlFor="password">
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <Button type="submit" loading={pending} className="w-full">
          {!pending && <LogIn className="h-4 w-4" aria-hidden />}
          {t.common.signIn}
        </Button>
        <FormError message={error} />
      </form>

      {demoAccounts.length > 0 && (
        <div className="mt-6 border-t border-stone-100 pt-4">
          <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{t.login.demoTitle}</p>
          <p className="mt-1 text-xs text-stone-500">{t.login.demoText('SEED_USER_PASSWORD', '.env')}</p>
          <ul className="mt-3 grid gap-1">
            {demoAccounts.map((account) => (
              <li key={account.email}>
                <button
                  type="button"
                  onClick={() => setEmail(account.email)}
                  className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-stone-50"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-stone-800">{account.name}</span>
                    <span className="block truncate text-xs text-stone-500">{account.email}</span>
                  </span>
                  <span className="shrink-0 text-xs text-stone-500">{t.enums.role[account.role]}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
