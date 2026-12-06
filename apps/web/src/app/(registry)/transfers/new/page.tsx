import { ListChecks } from 'lucide-react';
import type { Metadata } from 'next';
import { Forbidden } from '@/components/forbidden';
import { LegalNotice } from '@/components/legal-notice';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui';
import { isoDate } from '@/lib/format';
import { getI18n } from '@/lib/i18n/server';
import { firstParam, isUuid } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Page, Parcel, ParcelDetail, Party, RegistryDocument } from '@/lib/types';
import { InitiateTransferForm, type SelectedParcel } from './initiate-transfer-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.transferForm.title };
}

export default async function NewTransferPage({ searchParams }: PageProps<'/transfers/new'>) {
  const me = await requireMe();
  if (!can(me.role, 'transfer.initiate')) return <Forbidden />;
  const { t } = await getI18n();

  const requested = firstParam((await searchParams).parcelId);
  const parcelId = requested && isUuid(requested) ? requested : undefined;
  const [parcels, parties, initial] = await Promise.all([
    apiGet<Page<Parcel>>('/parcels?pageSize=100'),
    apiGet<Page<Party>>('/parties?pageSize=100'),
    parcelId ? loadParcel(parcelId) : Promise.resolve(null),
  ]);

  return (
    <>
      <PageHeader
        back={{ href: '/transfers', label: t.nav.transfers }}
        eyebrow={t.enums.role.CONVEYANCER}
        title={t.transferForm.title}
        description={t.transferForm.description}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardBody className="py-6">
            <InitiateTransferForm
              parcels={parcels.items}
              parties={parties.items.filter((party) => !party.erased)}
              initial={initial}
              today={isoDate()}
            />
          </CardBody>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader icon={ListChecks} title={t.transferForm.beforeTitle} />
            <CardBody>
              <ol className="list-decimal space-y-2 pl-4 text-sm text-stone-600">
                {t.transferForm.before.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ol>
            </CardBody>
          </Card>
          <LegalNotice />
        </div>
      </div>
    </>
  );
}

async function loadParcel(id: string): Promise<SelectedParcel> {
  const [parcel, documents] = await Promise.all([
    apiGet<ParcelDetail>(`/parcels/${id}`),
    apiGet<RegistryDocument[]>(`/parcels/${id}/documents`),
  ]);
  return { parcel, deeds: documents.filter((document) => document.docType === 'DEED') };
}
