import { ListChecks } from 'lucide-react';
import type { Metadata } from 'next';
import { Forbidden } from '@/components/forbidden';
import { LegalNotice } from '@/components/legal-notice';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui';
import { isoDate } from '@/lib/format';
import { firstParam, isUuid } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Page, Parcel, ParcelDetail, Party, RegistryDocument } from '@/lib/types';
import { InitiateTransferForm, type SelectedParcel } from './initiate-transfer-form';

export const metadata: Metadata = { title: 'Initiate a transfer' };

export default async function NewTransferPage({ searchParams }: PageProps<'/transfers/new'>) {
  const me = await requireMe();
  if (!can(me.role, 'transfer.initiate')) return <Forbidden what="transfer initiation" />;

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
        back={{ href: '/transfers', label: 'Transfers' }}
        eyebrow="Conveyancer"
        title="Initiate a transfer"
        description="Record a change of ownership that a deed has already executed. The transfer stays pending until independent registrars approve it."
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
            <CardHeader icon={ListChecks} title="Before you start" />
            <CardBody>
              <ol className="list-decimal space-y-2 pl-4 text-sm text-stone-600">
                <li>The deed must be executed and recorded on the parcel as a document of type Deed.</li>
                <li>The new owner must be recorded as a party.</li>
                <li>The completion date is the legal date stated in the deed, not today&apos;s date.</li>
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
