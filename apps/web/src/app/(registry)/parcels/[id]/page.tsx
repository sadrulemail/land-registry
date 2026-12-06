import { DOCUMENT_TYPES } from '@landreg/contracts';
import {
  ArrowRightLeft,
  Download,
  FileSearch,
  FileText,
  FingerprintPattern,
  Landmark,
  ScrollText,
  UserRound,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Hash } from '@/components/hash';
import { LegalNotice } from '@/components/legal-notice';
import { TransferListItem } from '@/components/transfer-summary';
import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  CardHeader,
  DetailList,
  EmptyState,
  PageHeader,
  Table,
  Td,
  Th,
  cx,
  linkClass,
} from '@/components/ui';
import { type Formatter, isoDate } from '@/lib/format';
import { type Dictionary, partyName } from '@/lib/i18n/dictionaries';
import { getI18n } from '@/lib/i18n/server';
import { isUuid } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { districtName, plotPlace, plotTitle } from '@/lib/plot';
import { apiGet, requireMe } from '@/lib/server-api';
import type {
  Encumbrance,
  LandTax,
  Mutation,
  OwnershipRecord,
  Page,
  ParcelDetail,
  RegistryDocument,
  Transfer,
} from '@/lib/types';
import { EditParcel } from './edit-parcel';
import { IntegrityPanel } from './integrity-panel';
import { EncumbranceCard, LandTaxCard, MutationCard } from './land-records';
import { UploadDocument } from './upload-document';

/** One fetch per request, shared by the page and its metadata. */
const getParcel = cache(async (id: string) => {
  if (!isUuid(id)) notFound();
  return apiGet<ParcelDetail>(`/parcels/${id}`);
});

export async function generateMetadata({ params }: PageProps<'/parcels/[id]'>): Promise<Metadata> {
  const parcel = await getParcel((await params).id);
  const { t, f } = await getI18n();
  return { title: `${plotTitle(parcel, t, f)}, ${t.plot.mouza(parcel.mouza, f.digits(parcel.jlNumber))}` };
}

export default async function ParcelPage({ params }: PageProps<'/parcels/[id]'>) {
  const { id } = await params;
  const [me, parcel, { t, f, locale }] = await Promise.all([requireMe(), getParcel(id), getI18n()]);
  const [history, documents, transfers, mutations, landTax, encumbrances] = await Promise.all([
    apiGet<OwnershipRecord[]>(`/parcels/${id}/history`),
    apiGet<RegistryDocument[]>(`/parcels/${id}/documents`),
    apiGet<Page<Transfer>>(`/transfers?parcelId=${id}&pageSize=50`),
    apiGet<Mutation[]>(`/parcels/${id}/mutations`),
    apiGet<LandTax>(`/parcels/${id}/land-tax`),
    apiGet<Encumbrance[]>(`/parcels/${id}/encumbrances`),
  ]);
  const blocking = parcel.records.blockingEncumbrances;
  const canTransfer = can(me.role, 'transfer.initiate') && !parcel.pendingTransferId && blocking === 0;
  const documentChoices = documents.map(({ id: documentId, fileName, docType }) => ({
    id: documentId,
    fileName,
    docType,
  }));
  const today = isoDate();

  return (
    <>
      <PageHeader
        back={{ href: '/parcels', label: t.nav.parcels }}
        eyebrow={`${t.parcel.eyebrow} · ${districtName(parcel.districtCode, locale)}`}
        title={plotTitle(parcel, t, f)}
        description={
          <>
            <p>{plotPlace(parcel, t, f)}</p>
            <p className="mt-0.5 text-stone-500">{parcel.address}</p>
          </>
        }
        actions={
          <>
            <ButtonLink href={`/parcels/${parcel.id}/report`} variant="secondary">
              <FileSearch className="h-4 w-4" aria-hidden /> {t.parcel.report}
            </ButtonLink>
            {canTransfer && (
              <ButtonLink href={`/transfers/new?parcelId=${parcel.id}`}>
                <ArrowRightLeft className="h-4 w-4" aria-hidden /> {t.overview.initiateTransfer}
              </ButtonLink>
            )}
          </>
        }
      />

      {blocking > 0 && (
        <Alert tone="error" title={t.parcel.blockedTitle} className="mb-6">
          {t.parcel.blockedText(blocking, f.count(blocking))}
        </Alert>
      )}

      {parcel.pendingTransferId && (
        <Alert
          tone="warning"
          title={t.parcel.pendingTransferTitle}
          className="mb-6"
          action={
            <ButtonLink href={`/transfers/${parcel.pendingTransferId}`} variant="secondary" size="sm">
              {t.parcel.openTransfer}
            </ButtonLink>
          }
        >
          {t.parcel.pendingTransferText}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader
              icon={ScrollText}
              title={t.parcel.historyTitle}
              description={t.parcel.historyDescription}
            />
            <OwnershipTimeline records={history} t={t} f={f} />
          </Card>

          <MutationCard
            parcel={parcel}
            mutations={mutations}
            canApply={can(me.role, 'mutation.apply')}
            canDecide={can(me.role, 'mutation.decide')}
            t={t}
            f={f}
            today={today}
          />
          <LandTaxCard
            parcel={parcel}
            landTax={landTax}
            canRecord={can(me.role, 'landTax.record')}
            canVoid={can(me.role, 'landTax.void')}
            documents={documentChoices}
            t={t}
            f={f}
            today={today}
          />
          <EncumbranceCard
            parcel={parcel}
            encumbrances={encumbrances}
            canManage={can(me.role, 'encumbrance.manage')}
            documents={documentChoices}
            t={t}
            f={f}
            today={today}
          />

          <Card>
            <CardHeader
              icon={FileText}
              title={t.parcel.documentsTitle}
              description={t.parcel.documentsDescription}
            />
            {documents.length === 0 ? (
              <EmptyState icon={FileText} title={t.parcel.noDocuments} />
            ) : (
              <Table caption={t.parcel.documentsCaption} minWidth="min-w-[480px]">
                <thead>
                  <tr>
                    <Th>{t.parcel.colDocument}</Th>
                    <Th>SHA-256</Th>
                    <Th>{t.parcel.colAnchored}</Th>
                    <Th className="text-right">
                      <span className="sr-only">{t.common.download}</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((document) => (
                    <tr key={document.id}>
                      <Td>
                        <div className="flex items-center gap-2">
                          <Badge tone={document.docType === 'DEED' ? 'green' : 'neutral'}>
                            {t.enums.documentType[document.docType]}
                          </Badge>
                          <span className="font-medium [overflow-wrap:anywhere] text-stone-900">
                            {document.fileName}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-stone-500">
                          {f.bytes(document.sizeBytes)}
                          {document.description && ` · ${document.description}`}
                        </p>
                      </Td>
                      <Td>
                        <Hash value={document.sha256} keep={6} label={t.common.copyFingerprint} />
                      </Td>
                      <Td className="whitespace-nowrap">
                        <p className="text-stone-700">{f.date(document.anchoredAt)}</p>
                        <p className="text-xs text-stone-500">
                          {t.common.block(f.count(document.anchoredBlock))}
                        </p>
                      </Td>
                      <Td className="text-right">
                        <a
                          href={`/api/v1/documents/${document.id}/content`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                          aria-label={t.common.downloadFile(document.fileName)}
                          title={t.common.download}
                        >
                          <Download className="h-4 w-4" aria-hidden />
                        </a>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            {can(me.role, 'document.upload') && (
              <UploadDocument parcelId={parcel.id} documentTypes={[...DOCUMENT_TYPES]} />
            )}
          </Card>

          <Card>
            <CardHeader
              icon={ArrowRightLeft}
              title={t.parcel.transfersTitle}
              description={t.parcel.transfersDescription}
            />
            {transfers.items.length === 0 ? (
              <EmptyState icon={ArrowRightLeft} title={t.parcel.noTransfers} />
            ) : (
              <ul className="divide-y divide-stone-100">
                {transfers.items.map((transfer) => (
                  <TransferListItem key={transfer.id} transfer={transfer} showParcel={false} t={t} f={f} />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader icon={UserRound} title={t.parcel.ownerTitle} />
            <DetailList
              items={[
                {
                  label: t.parcel.owner,
                  value: (
                    <Link href={`/parties/${parcel.currentOwner.id}`} className={linkClass}>
                      {partyName(parcel.currentOwner, locale)}
                    </Link>
                  ),
                  // The other script's name beneath: the deed's English one, or the khatian's Bangla one.
                  hint:
                    locale === 'bn'
                      ? parcel.currentOwner.nameBn
                        ? parcel.currentOwner.displayName
                        : undefined
                      : (parcel.currentOwner.nameBn ?? undefined),
                },
                { label: t.parcel.kind, value: t.enums.partyKind[parcel.currentOwner.kind] },
                { label: t.plot.ownedSince, value: f.date(parcel.ownedSince) },
                {
                  label: t.parcel.ledgerReference,
                  value: <Hash value={parcel.currentOwner.ref} keep={4} />,
                  hint: t.parcel.ledgerReferenceHint,
                },
              ]}
            />
          </Card>

          <Card>
            <CardHeader
              icon={Landmark}
              title={t.parcel.detailsTitle}
              action={can(me.role, 'parcel.register') ? <EditParcel parcel={parcel} /> : undefined}
            />
            <DetailList
              items={[
                {
                  label: t.plot.district,
                  value: districtName(parcel.districtCode, locale),
                  hint: parcel.districtCode,
                },
                { label: t.plot.upazila, value: parcel.upazila },
                { label: t.plot.mouzaLabel, value: parcel.mouza },
                { label: t.plot.jlNumber, value: f.digits(parcel.jlNumber) },
                { label: t.plot.survey, value: t.enums.survey[parcel.surveyType] },
                { label: t.plot.dagNumber, value: f.digits(parcel.dagNumber) },
                { label: t.plot.khatianNumber, value: f.digits(parcel.khatianNumber) },
                { label: t.plot.area, value: f.area(parcel.areaDecimals) },
                { label: t.plot.landUse, value: t.enums.landUse[parcel.landUse] },
                { label: t.plot.landClass, value: parcel.landClass ?? '—' },
                {
                  label: t.plot.plotKey,
                  value: <span className="font-mono text-xs [overflow-wrap:anywhere]">{parcel.plotKey}</span>,
                },
                { label: t.parcel.registered, value: f.dateTime(parcel.createdAt) },
                {
                  label: t.parcel.lastChanged,
                  value: f.dateTime(parcel.updatedAt),
                  hint: t.common.version(f.count(parcel.version)),
                },
              ]}
            />
          </Card>

          <Card>
            <CardHeader icon={FingerprintPattern} title={t.parcel.ledgerTitle} />
            <DetailList
              items={[
                { label: t.parcel.parcelId, value: <Hash value={parcel.onchainId} keep={6} /> },
                { label: t.parcel.detailsHash, value: <Hash value={parcel.metadataHash} keep={6} /> },
                {
                  label: t.parcel.registration,
                  value: <Hash value={parcel.registeredTxHash} keep={6} label={t.common.copyTransaction} />,
                },
                { label: t.parcel.block, value: f.count(parcel.registeredBlock) },
              ]}
            />
          </Card>

          <IntegrityPanel parcelId={parcel.id} />
          <LegalNotice />
        </div>
      </div>
    </>
  );
}

function OwnershipTimeline({ records, t, f }: { records: OwnershipRecord[]; t: Dictionary; f: Formatter }) {
  if (records.length === 0) return <EmptyState icon={ScrollText} title={t.parcel.noHistory} />;
  const newestFirst = [...records].reverse();
  return (
    <ol className="px-5 py-5">
      {newestFirst.map((record, index) => {
        const current = record.effectiveTo === null && record.supersededAt === null;
        const last = index === newestFirst.length - 1;
        return (
          <li key={record.id} className="relative pb-6 pl-8 last:pb-0">
            {!last && <span className="absolute top-5 bottom-0 left-[7px] w-px bg-stone-200" aria-hidden />}
            <span
              className={cx(
                'absolute top-1 left-0 h-[15px] w-[15px] rounded-full border-2',
                current ? 'border-brand-700 bg-brand-500' : 'border-stone-300 bg-white',
              )}
              aria-hidden
            />
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-stone-900">{partyName(record.party, f.locale)}</p>
              {current && <Badge tone="green">{t.parcel.currentOwner}</Badge>}
              {record.party.erased && <Badge>{t.common.personalDataErased}</Badge>}
            </div>
            <p className="mt-0.5 text-sm text-stone-700">
              {f.date(record.effectiveFrom)} –{' '}
              {record.effectiveTo ? f.date(record.effectiveTo) : t.common.present}
              <span className="text-stone-500">
                {' · '}
                {record.source === 'REGISTRATION' ? (
                  t.parcel.firstRegistration
                ) : record.transferId ? (
                  <Link href={`/transfers/${record.transferId}`} className={linkClass}>
                    {t.parcel.byTransfer}
                  </Link>
                ) : (
                  t.parcel.byTransfer
                )}
              </span>
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
              <span>{t.common.recordedAt(f.dateTime(record.recordedAt))}</span>
              {record.supersededAt && <span>· {t.parcel.superseded(f.dateTime(record.supersededAt))}</span>}
              <span className="inline-flex items-center gap-1">
                · {t.common.tx} <Hash value={record.txHash} keep={4} label={t.common.copyTransaction} />
              </span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
