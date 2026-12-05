import { humanize } from '@/lib/format';
import { navFor } from '@/lib/permissions';
import type { Me } from '@/lib/types';
import { Brand } from './brand';
import { NavLinks } from './nav-links';
import { SignOutButton } from './sign-out-button';

export function Header({ me }: { me: Me }) {
  return (
    <header className="bg-brand-950 text-white print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Brand />
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden text-right leading-tight sm:block">
            <p className="text-sm font-medium">{me.name}</p>
            <p className="text-xs text-brand-200">
              {humanize(me.role)} · {me.organizationName}
            </p>
          </div>
          <SignOutButton />
        </div>
      </div>
      <div className="border-t border-white/10 bg-brand-900">
        <div className="mx-auto max-w-7xl px-2 sm:px-4">
          <NavLinks items={navFor(me.role)} />
        </div>
      </div>
    </header>
  );
}
