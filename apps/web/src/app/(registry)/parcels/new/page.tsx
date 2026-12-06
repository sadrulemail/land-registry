import { FileLock2 } from 'lucide-react';
import type { Metadata } from 'next';
import { Forbidden } from '@/components/forbidden';
import { LegalNotice } from '@/components/legal-notice';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui';
import { isoDate } from '@/lib/format';
import { getI18n } from '@/lib/i18n/server';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Page, Party } from '@/lib/types';
import { RegisterParcelForm } from './register-parcel-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.parcelForm.title };
}

export default async function NewParcelPage() {
  const me = await requireMe();
  if (!can(me.role, 'parcel.register')) return <Forbidden />;
  const { t } = await getI18n();

  const parties = await apiGet<Page<Party>>('/parties?pageSize=100');

  return (
    <>
      <PageHeader
        back={{ href: '/parcels', label: t.nav.parcels }}
        eyebrow={t.enums.role.REGISTRAR}
        title={t.parcelForm.title}
        description={t.parcelForm.description}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardBody className="py-6">
            <RegisterParcelForm parties={parties.items.filter((party) => !party.erased)} today={isoDate()} />
          </CardBody>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader icon={FileLock2} title={t.parcelForm.ledgerTitle} />
            <CardBody className="space-y-3 text-sm text-stone-600">
              <p>
                <strong className="font-medium text-stone-900">{t.parcelForm.onLedger}</strong>{' '}
                {t.parcelForm.onLedgerText}
              </p>
              <p>
                <strong className="font-medium text-stone-900">{t.parcelForm.offLedger}</strong>{' '}
                {t.parcelForm.offLedgerText}
              </p>
            </CardBody>
          </Card>
          <LegalNotice />
        </div>
      </div>
    </>
  );
}
