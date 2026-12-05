import { LandPlot, ShieldCheck, UserRound } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Hash } from '@/components/hash';
import { Alert, Card, CardBody, CardHeader, DetailList, EmptyState, PageHeader } from '@/components/ui';
import { formatArea, formatDate, formatDateTime, humanize } from '@/lib/format';
import { isUuid } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Page, Parcel, Party } from '@/lib/types';
import { EraseParty } from './erase-party';

const getParty = cache(async (id: string) => {
  if (!isUuid(id)) notFound();
  return apiGet<Party>(`/parties/${id}`);
});

export async function generateMetadata({ params }: PageProps<'/parties/[id]'>): Promise<Metadata> {
  const party = await getParty((await params).id);
  return { title: party.displayName };
}

export default async function PartyPage({ params }: PageProps<'/parties/[id]'>) {
  const { id } = await params;
  const [me, party] = await Promise.all([requireMe(), getParty(id)]);
  const parcels = await apiGet<Page<Parcel>>(`/parcels?ownerPartyId=${id}&pageSize=100`);
  const contactVisible = can(me.role, 'party.seeContact');

  return (
    <>
      <PageHeader
        back={{ href: '/parties', label: 'Parties' }}
        eyebrow={humanize(party.kind)}
        title={party.displayName}
        actions={can(me.role, 'party.erase') && !party.erased ? <EraseParty partyId={party.id} /> : undefined}
      />

      {party.erased && (
        <Alert tone="info" title="Personal data erased" className="mb-6">
          This party&apos;s name and contact details were erased on {formatDateTime(party.erasedAt)}. The
          pseudonymous ledger reference is kept, so ownership history stays complete without identifying
          anyone.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader icon={UserRound} title="Details" />
            <DetailList
              items={[
                { label: 'Kind', value: humanize(party.kind) },
                {
                  label: 'Contact email',
                  value: contactVisible ? (
                    (party.contactEmail ?? '—')
                  ) : (
                    <span className="text-stone-500">Hidden for your role</span>
                  ),
                },
                { label: 'Recorded', value: formatDateTime(party.createdAt) },
                {
                  label: 'Ledger reference',
                  value: <Hash value={party.ref} full />,
                  hint: 'A keyed hash of the party id. It identifies the party on the ledger without revealing who they are.',
                },
              ]}
            />
          </Card>

          <Card>
            <CardHeader icon={LandPlot} title="Parcels recorded against this party" />
            {parcels.items.length === 0 ? (
              <EmptyState icon={LandPlot} title="No parcels at present" />
            ) : (
              <ul className="divide-y divide-stone-100">
                {parcels.items.map((parcel) => (
                  <li key={parcel.id}>
                    <Link
                      href={`/parcels/${parcel.id}`}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 hover:bg-stone-50"
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-stone-900">
                          {parcel.jurisdiction} · {parcel.titleNumber}
                        </span>
                        <span className="block truncate text-sm text-stone-600">{parcel.address}</span>
                      </span>
                      <span className="text-xs text-stone-500">
                        {humanize(parcel.landUse)} · {formatArea(parcel.areaSqM)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="self-start">
          <CardHeader icon={ShieldCheck} title="Privacy" />
          <CardBody className="space-y-3 text-sm text-stone-600">
            <p>Names and contact details are kept off the ledger, which cannot forget.</p>
            <p>
              On a valid erasure request an administrator can erase them here. Erasure is refused while the
              party still owns a parcel or is part of a pending transfer.
            </p>
            <p className="text-xs text-stone-500">Recorded {formatDate(party.createdAt)}.</p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
