import { LandPlot, ShieldCheck, UserRound } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Hash } from '@/components/hash';
import { Alert, Card, CardBody, CardHeader, DetailList, EmptyState, PageHeader } from '@/components/ui';
import { partyName } from '@/lib/i18n/dictionaries';
import { getI18n } from '@/lib/i18n/server';
import { isUuid } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { plotPlace, plotTitle } from '@/lib/plot';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Page, Parcel, Party } from '@/lib/types';
import { EraseParty } from './erase-party';

const getParty = cache(async (id: string) => {
  if (!isUuid(id)) notFound();
  return apiGet<Party>(`/parties/${id}`);
});

export async function generateMetadata({ params }: PageProps<'/parties/[id]'>): Promise<Metadata> {
  const party = await getParty((await params).id);
  const { t, locale } = await getI18n();
  return { title: party.erased ? t.common.personalDataErased : partyName(party, locale) };
}

export default async function PartyPage({ params }: PageProps<'/parties/[id]'>) {
  const { id } = await params;
  const [me, party, { t, f, locale }] = await Promise.all([requireMe(), getParty(id), getI18n()]);
  const parcels = await apiGet<Page<Parcel>>(`/parcels?ownerPartyId=${id}&pageSize=100`);
  const contactVisible = can(me.role, 'party.seeContact');
  const hidden = <span className="text-stone-500">{t.common.hiddenForRole}</span>;
  const contact = (value: string | null) => (contactVisible ? (value ?? '—') : hidden);
  const person = party.kind === 'PERSON';

  return (
    <>
      <PageHeader
        back={{ href: '/parties', label: t.nav.parties }}
        eyebrow={t.enums.partyKind[party.kind]}
        title={partyName(party, locale)}
        description={locale === 'bn' && party.nameBn ? party.displayName : (party.nameBn ?? undefined)}
        actions={can(me.role, 'party.erase') && !party.erased ? <EraseParty partyId={party.id} /> : undefined}
      />

      {party.erased && (
        <Alert tone="info" title={t.common.personalDataErased} className="mb-6">
          {t.party.erasedText(f.dateTime(party.erasedAt))}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader icon={UserRound} title={t.party.detailsTitle} />
            <DetailList
              items={[
                { label: t.partyForm.kind, value: t.enums.partyKind[party.kind] },
                { label: t.partyForm.displayName, value: party.displayName },
                { label: t.partyForm.nameBn, value: party.nameBn ?? '—' },
                ...(person
                  ? [
                      {
                        label: t.report.guardian,
                        value:
                          party.guardianName && party.guardianRelation
                            ? `${t.enums.guardianRelation[party.guardianRelation]}: ${party.guardianName}`
                            : '—',
                      },
                    ]
                  : []),
                {
                  label: t.partyForm.idType,
                  value:
                    party.idType && party.idNumber ? (
                      <>
                        {t.enums.idType[party.idType]}:{' '}
                        <span className="font-mono text-[13px]">{f.digits(party.idNumber)}</span>
                      </>
                    ) : (
                      '—'
                    ),
                  hint: !contactVisible && party.idNumber ? t.party.maskedHint : undefined,
                },
                { label: t.partyForm.tin, value: contact(party.tin && f.digits(party.tin)) },
                { label: t.partyForm.phone, value: contact(party.phone) },
                { label: t.partyForm.postalAddress, value: contact(party.postalAddress) },
                { label: t.partyForm.contactEmail, value: contact(party.contactEmail) },
                { label: t.party.recorded, value: f.dateTime(party.createdAt) },
                {
                  label: t.parcel.ledgerReference,
                  value: <Hash value={party.ref} full />,
                  hint: t.party.ledgerReferenceHint,
                },
              ]}
            />
          </Card>

          <Card>
            <CardHeader icon={LandPlot} title={t.party.parcelsTitle} />
            {parcels.items.length === 0 ? (
              <EmptyState icon={LandPlot} title={t.party.noParcels} />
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
                          {plotTitle(parcel, t, f)}
                        </span>
                        <span className="block truncate text-sm text-stone-600">
                          {plotPlace(parcel, t, f)}
                        </span>
                      </span>
                      <span className="text-xs text-stone-500">
                        {t.enums.landUse[parcel.landUse]} · {f.area(parcel.areaDecimals)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="self-start">
          <CardHeader icon={ShieldCheck} title={t.party.privacyTitle} />
          <CardBody className="space-y-3 text-sm text-stone-600">
            {t.party.privacy.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
