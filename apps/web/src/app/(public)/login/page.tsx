import { ArrowRight, FileCheck, ListChecks, ScrollText } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LegalNotice } from '@/components/legal-notice';
import { Card, CardBody, CardHeader, linkClass } from '@/components/ui';
import { getI18n } from '@/lib/i18n/server';
import { safeNextPath } from '@/lib/navigation';
import { getMe } from '@/lib/server-api';
import { type DemoAccount, LoginForm } from './login-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.login.title };
}

/** Accounts `pnpm seed` creates. Listed only in development; their password is SEED_USER_PASSWORD in .env. */
const DEMO_ACCOUNTS: DemoAccount[] = [
  { email: 'registrar1@registry.test', name: 'Nusrat Jahan', role: 'REGISTRAR' },
  { email: 'registrar2@registry.test', name: 'Tanvir Hasan', role: 'REGISTRAR' },
  { email: 'conveyancer@lawpartners.test', name: 'Farhana Haque', role: 'CONVEYANCER' },
  { email: 'conveyancer@estates.test', name: 'Rafiqul Islam', role: 'CONVEYANCER' },
  { email: 'agent@estates.test', name: 'Mahmudul Alam', role: 'AGENT' },
  { email: 'auditor@assurance.test', name: 'Shirin Sultana', role: 'AUDITOR' },
];

const FEATURE_ICONS = [ScrollText, FileCheck, ListChecks] as const;

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const next = safeNextPath((await searchParams).next);
  const me = await getMe().catch(() => null);
  if (me) redirect(next);
  const { t } = await getI18n();

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_420px]">
      <section>
        <p className="text-xs font-semibold tracking-wider text-brand-700 uppercase">{t.login.eyebrow}</p>
        <h1 className="mt-3 max-w-xl font-serif text-4xl leading-tight font-semibold tracking-tight text-stone-900 sm:text-5xl">
          {t.login.headline}
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-stone-600">{t.login.intro}</p>
        <ul className="mt-8 grid max-w-xl gap-5">
          {t.login.features.map(({ title, text }, index) => {
            const Icon = FEATURE_ICONS[index] ?? ScrollText;
            return (
              <li key={title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-100">
                  <Icon className="h-5 w-5 text-brand-800" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-stone-900">{title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-stone-600">{text}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <LegalNotice className="mt-8 max-w-xl" />
      </section>

      <div className="space-y-4">
        <Card>
          <CardHeader title={t.login.title} description={t.login.cardDescription} />
          <CardBody>
            <LoginForm
              next={next}
              demoAccounts={process.env.NODE_ENV === 'production' ? [] : DEMO_ACCOUNTS}
            />
          </CardBody>
        </Card>
        <p className="text-center text-sm text-stone-600">
          {t.login.verifyPrompt}{' '}
          <Link href="/verify" className={`${linkClass} inline-flex items-center gap-1`}>
            {t.login.verifyLink} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </p>
      </div>
    </div>
  );
}
