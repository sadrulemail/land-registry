import { FileLock2 } from 'lucide-react';
import type { Metadata } from 'next';
import { Forbidden } from '@/components/forbidden';
import { LegalNotice } from '@/components/legal-notice';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui';
import { isoDate } from '@/lib/format';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Page, Party } from '@/lib/types';
import { RegisterParcelForm } from './register-parcel-form';

export const metadata: Metadata = { title: 'Register a parcel' };

export default async function NewParcelPage() {
  const me = await requireMe();
  if (!can(me.role, 'parcel.register')) return <Forbidden what="parcel registration" />;

  const parties = await apiGet<Page<Party>>('/parties?pageSize=100');

  return (
    <>
      <PageHeader
        back={{ href: '/parcels', label: 'Parcels' }}
        eyebrow="Registrar"
        title="Register a parcel"
        description="Enter the parcel exactly as the official land register shows it. Registration is signed with your registrar key and cannot be undone; later corrections are kept in the audit trail."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardBody className="py-6">
            <RegisterParcelForm parties={parties.items.filter((party) => !party.erased)} today={isoDate()} />
          </CardBody>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader icon={FileLock2} title="What goes on the ledger" />
            <CardBody className="space-y-3 text-sm text-stone-600">
              <p>
                <strong className="font-medium text-stone-900">On the ledger:</strong> the parcel&apos;s id,
                derived from its jurisdiction and title number; a SHA-256 hash of its details; and the
                owner&apos;s pseudonymous reference.
              </p>
              <p>
                <strong className="font-medium text-stone-900">Kept off the ledger:</strong> the owner&apos;s
                name and contact details. They stay in the registry database, where they can be corrected or
                erased.
              </p>
            </CardBody>
          </Card>
          <LegalNotice />
        </div>
      </div>
    </>
  );
}
