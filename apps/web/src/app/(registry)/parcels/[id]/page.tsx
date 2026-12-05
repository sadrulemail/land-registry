import { DOCUMENT_TYPES } from '@landreg/contracts';
import {
  ArrowRightLeft,
  Download,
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
import { formatArea, formatBytes, formatCount, formatDate, formatDateTime, humanize } from '@/lib/format';
import { isUuid } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { OwnershipRecord, Page, ParcelDetail, RegistryDocument, Transfer } from '@/lib/types';
import { EditParcel } from './edit-parcel';
import { IntegrityPanel } from './integrity-panel';
import { UploadDocument } from './upload-document';

/** One fetch per request, shared by the page and its metadata. */
const getParcel = cache(async (id: string) => {
  if (!isUuid(id)) notFound();
  return apiGet<ParcelDetail>(`/parcels/${id}`);
});

export async function generateMetadata({ params }: PageProps<'/parcels/[id]'>): Promise<Metadata> {
  const parcel = await getParcel((await params).id);
  return { title: `${parcel.jurisdiction} ${parcel.titleNumber}` };
}

export default async function ParcelPage({ params }: PageProps<'/parcels/[id]'>) {
  const { id } = await params;
  const [me, parcel] = await Promise.all([requireMe(), getParcel(id)]);
  const [history, documents, transfers] = await Promise.all([
    apiGet<OwnershipRecord[]>(`/parcels/${id}/history`),
    apiGet<RegistryDocument[]>(`/parcels/${id}/documents`),
    apiGet<Page<Transfer>>(`/transfers?parcelId=${id}&pageSize=50`),
  ]);
  const canTransfer = can(me.role, 'transfer.initiate') && !parcel.pendingTransferId;

  return (
    <>
      <PageHeader
        back={{ href: '/parcels', label: 'Parcels' }}
        eyebrow={`Parcel · ${parcel.jurisdiction}`}
        title={parcel.titleNumber}
        description={parcel.address}
        actions={
          canTransfer && (
            <ButtonLink href={`/transfers/new?parcelId=${parcel.id}`}>
              <ArrowRightLeft className="h-4 w-4" aria-hidden /> Initiate transfer
            </ButtonLink>
          )
        }
      />

      {parcel.pendingTransferId && (
        <Alert
          tone="warning"
          title="A transfer of this parcel is pending"
          className="mb-6"
          action={
            <ButtonLink href={`/transfers/${parcel.pendingTransferId}`} variant="secondary" size="sm">
              Open transfer
            </ButtonLink>
          }
        >
          No other transfer can start until registrars complete or cancel it.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader
              icon={ScrollText}
              title="Ownership history"
              description="Legal dates come from the register and the deeds; ledger dates show when this registry recorded them."
            />
            <OwnershipTimeline records={history} />
          </Card>

          <Card>
            <CardHeader
              icon={FileText}
              title="Documents"
              description="Each file's SHA-256 fingerprint is anchored on the ledger, so any later change is detectable."
            />
            {documents.length === 0 ? (
              <EmptyState icon={FileText} title="No documents yet" />
            ) : (
              <Table caption="Documents recorded against this parcel" minWidth="min-w-[480px]">
                <thead>
                  <tr>
                    <Th>Document</Th>
                    <Th>SHA-256</Th>
                    <Th>Anchored</Th>
                    <Th className="text-right">
                      <span className="sr-only">Download</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((document) => (
                    <tr key={document.id}>
                      <Td>
                        <div className="flex items-center gap-2">
                          <Badge tone={document.docType === 'DEED' ? 'green' : 'neutral'}>
                            {humanize(document.docType)}
                          </Badge>
                          <span className="font-medium [overflow-wrap:anywhere] text-stone-900">
                            {document.fileName}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-stone-500">
                          {formatBytes(document.sizeBytes)}
                          {document.description && ` · ${document.description}`}
                        </p>
                      </Td>
                      <Td>
                        <Hash value={document.sha256} keep={6} label="Copy fingerprint" />
                      </Td>
                      <Td className="whitespace-nowrap">
                        <p className="text-stone-700">{formatDate(document.anchoredAt)}</p>
                        <p className="text-xs text-stone-500">Block {formatCount(document.anchoredBlock)}</p>
                      </Td>
                      <Td className="text-right">
                        <a
                          href={`/api/v1/documents/${document.id}/content`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                          aria-label={`Download ${document.fileName}`}
                          title="Download"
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
              title="Transfers"
              description="Every transfer of this parcel, newest first."
            />
            {transfers.items.length === 0 ? (
              <EmptyState icon={ArrowRightLeft} title="No transfers recorded" />
            ) : (
              <ul className="divide-y divide-stone-100">
                {transfers.items.map((transfer) => (
                  <TransferListItem key={transfer.id} transfer={transfer} showParcel={false} />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader icon={UserRound} title="Registered owner" />
            <DetailList
              items={[
                {
                  label: 'Owner',
                  value: (
                    <Link href={`/parties/${parcel.currentOwner.id}`} className={linkClass}>
                      {parcel.currentOwner.displayName}
                    </Link>
                  ),
                },
                { label: 'Kind', value: humanize(parcel.currentOwner.kind) },
                { label: 'Owned since', value: formatDate(parcel.ownedSince) },
                {
                  label: 'Ledger reference',
                  value: <Hash value={parcel.currentOwner.ref} keep={4} />,
                  hint: 'Pseudonymous: the ledger never holds names.',
                },
              ]}
            />
          </Card>

          <Card>
            <CardHeader
              icon={Landmark}
              title="Parcel details"
              action={can(me.role, 'parcel.register') ? <EditParcel parcel={parcel} /> : undefined}
            />
            <DetailList
              items={[
                { label: 'Jurisdiction', value: parcel.jurisdiction },
                { label: 'Title number', value: parcel.titleNumber },
                { label: 'Land use', value: humanize(parcel.landUse) },
                { label: 'Area', value: formatArea(parcel.areaSqM) },
                { label: 'Registered', value: formatDateTime(parcel.createdAt) },
                {
                  label: 'Last changed',
                  value: formatDateTime(parcel.updatedAt),
                  hint: `Version ${parcel.version}`,
                },
              ]}
            />
          </Card>

          <Card>
            <CardHeader icon={FingerprintPattern} title="Ledger record" />
            <DetailList
              items={[
                { label: 'Parcel id', value: <Hash value={parcel.onchainId} keep={6} /> },
                { label: 'Details hash', value: <Hash value={parcel.metadataHash} keep={6} /> },
                {
                  label: 'Registration',
                  value: <Hash value={parcel.registeredTxHash} keep={6} label="Copy transaction" />,
                },
                { label: 'Block', value: formatCount(parcel.registeredBlock) },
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

function OwnershipTimeline({ records }: { records: OwnershipRecord[] }) {
  if (records.length === 0) return <EmptyState icon={ScrollText} title="No ownership recorded" />;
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
              <p className="font-medium text-stone-900">{record.party.displayName}</p>
              {current && <Badge tone="green">Current owner</Badge>}
              {record.party.erased && <Badge>Personal data erased</Badge>}
            </div>
            <p className="mt-0.5 text-sm text-stone-700">
              {formatDate(record.effectiveFrom)} –{' '}
              {record.effectiveTo ? formatDate(record.effectiveTo) : 'present'}
              <span className="text-stone-500">
                {' · '}
                {record.source === 'REGISTRATION' ? (
                  'first registration'
                ) : record.transferId ? (
                  <Link href={`/transfers/${record.transferId}`} className={linkClass}>
                    by transfer
                  </Link>
                ) : (
                  'by transfer'
                )}
              </span>
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
              <span>Recorded {formatDateTime(record.recordedAt)}</span>
              {record.supersededAt && <span>· superseded {formatDateTime(record.supersededAt)}</span>}
              <span className="inline-flex items-center gap-1">
                · tx <Hash value={record.txHash} keep={4} label="Copy transaction" />
              </span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
