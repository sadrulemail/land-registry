// The land records kept beside a parcel, as Bangladeshi land offices keep them: mutation (namjari) of the
// khatian, land development tax receipts (dakhila) and encumbrances. Server Components; the forms that
// change them are in land-record-forms.tsx.

import { ClipboardList, Lock, Receipt } from 'lucide-react';
import type { ReactNode } from 'react';
import { Hash } from '@/components/hash';
import {
  Badge,
  type BadgeTone,
  Card,
  CardHeader,
  DetailList,
  EmptyState,
  Table,
  Td,
  Th,
} from '@/components/ui';
import type { Formatter } from '@/lib/format';
import { type Dictionary, partyName } from '@/lib/i18n/dictionaries';
import type {
  Encumbrance,
  LandTax,
  LandTaxState,
  Mutation,
  MutationState,
  MutationStatus,
  ParcelDetail,
} from '@/lib/types';
import {
  ApplyMutationForm,
  DecideMutation,
  type DocumentChoice,
  RecordEncumbranceForm,
  RecordLandTaxForm,
  ReleaseEncumbrance,
  VoidLandTax,
} from './land-record-forms';

interface Common {
  t: Dictionary;
  f: Formatter;
  today: string;
}

const MUTATION_STATE_TONES: Record<MutationState, BadgeTone> = {
  UP_TO_DATE: 'green',
  PENDING: 'amber',
  NOT_APPLIED: 'amber',
  REJECTED: 'red',
};

const MUTATION_STATUS_TONES: Record<MutationStatus, BadgeTone> = {
  APPLIED: 'amber',
  APPROVED: 'green',
  REJECTED: 'red',
};

export const LAND_TAX_TONES: Record<LandTaxState, BadgeTone> = {
  PAID: 'green',
  DUE: 'amber',
  ARREARS: 'red',
  NO_RECORD: 'neutral',
};

/** Label–value pairs under a record, wrapping across the card's width. */
// Entries may be falsy (an empty string included) to leave them out.
function Facts({
  items,
}: {
  items: (false | '' | null | undefined | { label: string; value: ReactNode })[];
}) {
  const shown = items.filter((item): item is { label: string; value: ReactNode } => Boolean(item));
  return (
    <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
      {shown.map((item) => (
        <div key={item.label} className="flex min-w-0 gap-1.5">
          <dt className="shrink-0 text-stone-500">{item.label}:</dt>
          <dd className="min-w-0 [overflow-wrap:anywhere] text-stone-800">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ── Mutation ───────────────────────────────────────────────────────────────────────────────────────── */

export function MutationCard({
  parcel,
  mutations,
  canApply,
  canDecide,
  t,
  f,
  today,
}: Common & {
  parcel: ParcelDetail;
  mutations: Mutation[];
  canApply: boolean;
  canDecide: boolean;
}) {
  const state = parcel.records.mutation;
  // An owner applies once their title is recorded here and no case is open; the API checks again.
  const mayApply =
    canApply && !parcel.records.openMutationId && state !== 'UP_TO_DATE' && !parcel.currentOwner.erased;
  return (
    <Card>
      <CardHeader
        icon={ClipboardList}
        title={t.landRecords.mutationTitle}
        description={t.landRecords.mutationDescription}
        action={<Badge tone={MUTATION_STATE_TONES[state]}>{t.enums.mutationState[state]}</Badge>}
      />
      {mutations.length === 0 ? (
        <EmptyState icon={ClipboardList} title={t.landRecords.noMutations} />
      ) : (
        <ul className="divide-y divide-stone-100">
          {mutations.map((mutation) => (
            <li key={mutation.id} className="px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-stone-900">
                    {t.landRecords.caseNumber}: {f.digits(mutation.caseNumber)}
                  </p>
                  <p className="text-sm text-stone-600">{mutation.office}</p>
                </div>
                <Badge tone={MUTATION_STATUS_TONES[mutation.status]}>
                  {t.enums.mutationStatus[mutation.status]}
                </Badge>
              </div>
              <Facts
                items={[
                  { label: t.landRecords.applicant, value: partyName(mutation.party, f.locale) },
                  { label: t.landRecords.appliedOn, value: f.date(mutation.appliedOn) },
                  mutation.decidedOn && { label: t.landRecords.decidedOn, value: f.date(mutation.decidedOn) },
                  mutation.newKhatianNumber && {
                    label: t.landRecords.newKhatian,
                    value: f.digits(mutation.newKhatianNumber),
                  },
                  mutation.dcrNumber && {
                    label: t.landRecords.dcrNumber,
                    value: f.digits(mutation.dcrNumber),
                  },
                  mutation.decisionNote && { label: t.landRecords.note, value: mutation.decisionNote },
                  mutation.decidedTxHash && {
                    label: t.landRecords.ledgerTransaction,
                    value: <Hash value={mutation.decidedTxHash} keep={4} label={t.common.copyTransaction} />,
                  },
                ]}
              />
              {mutation.status === 'APPLIED' && canDecide && (
                <DecideMutation mutationId={mutation.id} today={today} />
              )}
            </li>
          ))}
        </ul>
      )}
      {mayApply && (
        <ApplyMutationForm
          parcelId={parcel.id}
          ownerName={partyName(parcel.currentOwner, f.locale)}
          today={today}
        />
      )}
    </Card>
  );
}

/* ── Land development tax ───────────────────────────────────────────────────────────────────────────── */

export function LandTaxCard({
  parcel,
  landTax,
  canRecord,
  canVoid,
  documents,
  t,
  f,
  today,
}: Common & {
  parcel: ParcelDetail;
  landTax: LandTax;
  canRecord: boolean;
  canVoid: boolean;
  documents: DocumentChoice[];
}) {
  const { status, payments } = landTax;
  const fileName = (id: string | null) => documents.find((document) => document.id === id)?.fileName;
  return (
    <Card>
      <CardHeader
        icon={Receipt}
        title={t.landRecords.landTaxTitle}
        description={t.landRecords.landTaxDescription}
        action={<Badge tone={LAND_TAX_TONES[status.state]}>{t.enums.landTaxState[status.state]}</Badge>}
      />
      <DetailList
        items={[
          { label: t.landRecords.currentFiscalYear, value: f.fiscalYear(status.currentFiscalYear) },
          {
            label: t.landRecords.latestPaid,
            value: status.latestPaidFiscalYear === null ? '—' : f.fiscalYear(status.latestPaidFiscalYear),
          },
          {
            label: t.landRecords.yearsInArrears,
            value: status.yearsInArrears === null ? '—' : f.count(status.yearsInArrears),
          },
        ]}
      />
      {payments.length === 0 ? (
        <EmptyState icon={Receipt} title={t.landRecords.noPayments} />
      ) : (
        <Table caption={t.landRecords.landTaxTitle} minWidth="min-w-[560px]">
          <thead>
            <tr>
              <Th>{t.landRecords.fiscalYear}</Th>
              <Th className="text-right">{t.landRecords.amount}</Th>
              <Th>{t.landRecords.receiptNumber}</Th>
              <Th>{t.landRecords.paidOn}</Th>
              {canVoid && (
                <Th>
                  <span className="sr-only">{t.landRecords.void}</span>
                </Th>
              )}
            </tr>
          </thead>
          <tbody>
            {payments.map((payment) => (
              <tr key={payment.id} className={payment.voided ? 'text-stone-400' : undefined}>
                <Td className="whitespace-nowrap">
                  <span className={payment.voided ? 'line-through' : 'font-medium text-stone-900'}>
                    {f.fiscalYear(payment.fiscalYear)}
                  </span>
                  {payment.voided && (
                    <p className="mt-1">
                      <Badge tone="neutral">{t.landRecords.voided}</Badge>
                      {payment.voidReason && <span className="ml-1.5 text-xs">{payment.voidReason}</span>}
                    </p>
                  )}
                </Td>
                <Td className="text-right whitespace-nowrap tabular-nums">
                  {payment.exempt ? (
                    <Badge tone="blue">{t.landRecords.exempt}</Badge>
                  ) : (
                    f.money(payment.amount, 'BDT')
                  )}
                </Td>
                <Td>
                  {f.digits(payment.receiptNumber)}
                  {payment.documentId && (
                    <a
                      href={`/api/v1/documents/${payment.documentId}/content`}
                      className="block text-xs text-brand-700 hover:underline"
                    >
                      {fileName(payment.documentId) ?? t.common.download}
                    </a>
                  )}
                </Td>
                <Td className="whitespace-nowrap">{f.date(payment.paidOn)}</Td>
                {canVoid && <Td>{!payment.voided && <VoidLandTax paymentId={payment.id} />}</Td>}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {canRecord && (
        <RecordLandTaxForm
          parcelId={parcel.id}
          currentFiscalYear={status.currentFiscalYear}
          documents={documents}
          today={today}
        />
      )}
    </Card>
  );
}

/* ── Encumbrances ───────────────────────────────────────────────────────────────────────────────────── */

export function EncumbranceCard({
  parcel,
  encumbrances,
  canManage,
  documents,
  t,
  f,
  today,
}: Common & {
  parcel: ParcelDetail;
  encumbrances: Encumbrance[];
  canManage: boolean;
  documents: DocumentChoice[];
}) {
  const { activeEncumbrances, blockingEncumbrances } = parcel.records;
  return (
    <Card>
      <CardHeader
        icon={Lock}
        title={t.landRecords.encumbrancesTitle}
        description={t.landRecords.encumbrancesDescription}
        action={
          activeEncumbrances > 0 ? (
            <Badge tone={blockingEncumbrances > 0 ? 'red' : 'amber'}>
              {f.count(activeEncumbrances)} {t.landRecords.active}
            </Badge>
          ) : undefined
        }
      />
      {encumbrances.length === 0 ? (
        <EmptyState icon={Lock} title={t.landRecords.noEncumbrances} />
      ) : (
        <ul className="divide-y divide-stone-100">
          {encumbrances.map((encumbrance) => (
            <li key={encumbrance.id} className={encumbrance.active ? 'px-5 py-4' : 'px-5 py-4 opacity-75'}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-stone-900">{t.enums.encumbranceKind[encumbrance.kind]}</p>
                  <p className="text-sm text-stone-600">{encumbrance.authority}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {encumbrance.active && encumbrance.blocksTransfer && (
                    <Badge tone="red">{t.landRecords.blocksTransfer}</Badge>
                  )}
                  <Badge tone={encumbrance.active ? 'amber' : 'neutral'}>
                    {encumbrance.active ? t.landRecords.active : t.landRecords.released}
                  </Badge>
                </div>
              </div>
              <Facts
                items={[
                  { label: t.landRecords.reference, value: f.digits(encumbrance.reference) },
                  { label: t.landRecords.effectiveFrom, value: f.date(encumbrance.effectiveFrom) },
                  encumbrance.releasedOn && {
                    label: t.landRecords.releasedOn,
                    value: f.date(encumbrance.releasedOn),
                  },
                  encumbrance.releaseReference && {
                    label: t.landRecords.releaseReference,
                    value: f.digits(encumbrance.releaseReference),
                  },
                  encumbrance.details && { label: t.landRecords.details, value: encumbrance.details },
                ]}
              />
              {encumbrance.active && canManage && (
                <div className="mt-3">
                  <ReleaseEncumbrance encumbranceId={encumbrance.id} documents={documents} today={today} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {canManage && <RecordEncumbranceForm parcelId={parcel.id} documents={documents} today={today} />}
    </Card>
  );
}
