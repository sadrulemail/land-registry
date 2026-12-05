import { ArrowRight, FileCheck, ListChecks, ScrollText } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LegalNotice } from '@/components/legal-notice';
import { Card, CardBody, CardHeader, linkClass } from '@/components/ui';
import { safeNextPath } from '@/lib/navigation';
import { getMe } from '@/lib/server-api';
import { type DemoAccount, LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };

/** Accounts `pnpm seed` creates. Listed only in development; their password is SEED_USER_PASSWORD in .env. */
const DEMO_ACCOUNTS: DemoAccount[] = [
  { email: 'registrar1@registry.test', name: 'Nadia Karim', role: 'Registrar' },
  { email: 'registrar2@registry.test', name: 'Tomas Reyes', role: 'Registrar' },
  { email: 'conveyancer@lawpartners.test', name: 'Priya Shah', role: 'Conveyancer' },
  { email: 'conveyancer@estates.test', name: 'Daniel Mensah', role: 'Conveyancer' },
  { email: 'agent@estates.test', name: 'Leila Haddad', role: 'Agent' },
  { email: 'auditor@assurance.test', name: 'Grace Liu', role: 'Auditor' },
];

const FEATURES = [
  {
    icon: ScrollText,
    title: 'Ownership history',
    text: 'Every period of ownership, with the legal dates from the deeds kept apart from when the registry recorded them.',
  },
  {
    icon: FileCheck,
    title: 'Tamper-evident documents',
    text: 'Deeds and surveys are fingerprinted with SHA-256 and anchored on the ledger. Any later change is detectable.',
  },
  {
    icon: ListChecks,
    title: 'Transfer audit trail',
    text: 'Transfers need independent registrar approvals, and every action joins a hash-chained, ledger-checkpointed log.',
  },
];

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const next = safeNextPath((await searchParams).next);
  const me = await getMe().catch(() => null);
  if (me) redirect(next);

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_420px]">
      <section>
        <p className="text-xs font-semibold tracking-wider text-brand-700 uppercase">
          For registry offices, law firms and real estate companies
        </p>
        <h1 className="mt-3 max-w-xl font-serif text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl">
          Property records anyone can check.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-stone-600">
          Register parcels, keep their documents and record ownership transfers with evidence that shows if
          anything was changed afterwards.
        </p>
        <ul className="mt-8 grid max-w-xl gap-5">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-100">
                <Icon className="h-5 w-5 text-brand-800" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-stone-900">{title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-stone-600">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <LegalNotice className="mt-8 max-w-xl" />
      </section>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Sign in" description="Use the account your organisation was given." />
          <CardBody>
            <LoginForm
              next={next}
              demoAccounts={process.env.NODE_ENV === 'production' ? [] : DEMO_ACCOUNTS}
            />
          </CardBody>
        </Card>
        <p className="text-center text-sm text-stone-600">
          Have a document to check?{' '}
          <Link href="/verify" className={`${linkClass} inline-flex items-center gap-1`}>
            Verify it without an account <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </p>
      </div>
    </div>
  );
}
