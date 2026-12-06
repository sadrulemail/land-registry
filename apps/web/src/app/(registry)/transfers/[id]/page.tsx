import {
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleX,
  Download,
  FileText,
  FingerprintPattern,
  type LucideIcon,
  UserCheck,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Hash } from '@/components/hash';
import { LegalNotice } from '@/components/legal-notice';
import { PartyFlow } from '@/components/transfer-summary';
import {
  Alert,
  ButtonLink,
  Card,
  CardHeader,
  DetailList,
  PageHeader,
  TransferStatusBadge,
  cx,
  linkClass,
} from '@/components/ui';
import type { Formatter } from '@/lib/format';
import { type Dictionary, partyName } from '@/lib/i18n/dictionaries';
import { getI18n } from '@/lib/i18n/server';
import { isUuid } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { plotPlace, plotTitle } from '@/lib/plot';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Me, Transfer } from '@/lib/types';
import { TransferActions } from './transfer-actions';

const getTransfer = cache(async (id: string) => {
  if (!isUuid(id)) notFound();
  return apiGet<Transfer>(`/transfers/${id}`);
});

export async function generateMetadata({ params }: PageProps<'/transfers/[id]'>): Promise<Metadata> {
  const transfer = await getTransfer((await params).id);
  const { t, f } = await getI18n();
  return { title: t.transfers.number(f.digits(transfer.onchainId)) };
}

/** What the signed-in user may do next; the API re-checks every rule when the action is sent. */
function availableActions(me: Me, transfer: Transfer) {
  const pending = transfer.status === 'PENDING';
  const mine = me.signerAddress?.toLowerCase();
  const approvedByMe =
    mine !== undefined &&
    transfer.approvals.some((approval) => approval.approverAddress.toLowerCase() === mine);
  const approvalsMet = transfer.approvals.length >= transfer.approvalsRequired;
  return {
    approvedByMe,
    canApprove: pending && can(me.role, 'transfer.approve') && !approvedByMe && !approvalsMet,
    canFinalize: pending && can(me.role, 'transfer.approve') && approvalsMet,
    canCancel:
      pending &&
      (can(me.role, 'transfer.cancelAny') ||
        (me.role === 'CONVEYANCER' && transfer.initiatedBy.id === me.id)),
  };
}

export default async function TransferPage({ params }: PageProps<'/transfers/[id]'>) {
  const { id } = await params;
  const [me, transfer, { t, f, locale }] = await Promise.all([requireMe(), getTransfer(id), getI18n()]);
  const from = partyName(transfer.from, locale);
  const to = partyName(transfer.to, locale);
  const actions = availableActions(me, transfer);
  const approvalsLeft = Math.max(0, transfer.approvalsRequired - transfer.approvals.length);
  const showActions = actions.canApprove || actions.canFinalize || actions.canCancel;

  return (
    <>
      <PageHeader
        back={{ href: '/transfers', label: t.nav.transfers }}
        eyebrow={`${t.transfers.number(f.digits(transfer.onchainId))} · ${t.enums.instrumentType[transfer.instrumentType]}`}
        title={
          <span className="flex">
            <PartyFlow from={from} to={to} toLabel={t.common.to} />
          </span>
        }
        description={
          <>
            <Link href={`/parcels/${transfer.parcel.id}`} className={linkClass}>
              {plotTitle(transfer.parcel, t, f)}
            </Link>{' '}
            — {plotPlace(transfer.parcel, t, f)}
          </>
        }
        actions={
          <TransferStatusBadge status={transfer.status} label={t.enums.transferStatus[transfer.status]} />
        }
      />

      <Progress transfer={transfer} t={t} f={f} />

      {transfer.status === 'CANCELLED' && (
        <Alert
          tone="info"
          title={t.transfer.cancelledTitle(t.enums.cancelReason[transfer.cancelReason ?? 'OTHER'])}
          className="mt-6"
        >
          {transfer.cancelNote ?? t.transfer.noNote} {t.transfer.stayedWith(from)}
        </Alert>
      )}
      {transfer.status === 'COMPLETED' && (
        <Alert
          tone="success"
          title={t.transfer.recordedTitle}
          className="mt-6"
          action={
            <ButtonLink href={`/parcels/${transfer.parcel.id}`} variant="secondary" size="sm">
              {t.landRecords.mutationTitle}
            </ButtonLink>
          }
        >
          {t.transfer.recordedText(f.date(transfer.completionDate), to, f.dateTime(transfer.closedAt))}{' '}
          {t.transfer.mutationReminder}
        </Alert>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader icon={FileText} title={t.transfer.conveyanceTitle} />
            <DetailList
              items={[
                {
                  label: t.transfer.from,
                  value: (
                    <Link href={`/parties/${transfer.from.id}`} className={linkClass}>
                      {from}
                    </Link>
                  ),
                },
                {
                  label: t.transfer.to,
                  value: (
                    <Link href={`/parties/${transfer.to.id}`} className={linkClass}>
                      {to}
                    </Link>
                  ),
                },
                { label: t.transfer.instrument, value: t.enums.instrumentType[transfer.instrumentType] },
                {
                  label: t.transfer.registration,
                  value:
                    transfer.instrumentNumber && transfer.instrumentYear && transfer.issuingOffice
                      ? t.report.instrumentReference(
                          f.digits(transfer.instrumentNumber),
                          f.digits(transfer.instrumentYear),
                          transfer.issuingOffice,
                        )
                      : '—',
                },
                {
                  label: t.transfer.completionDate,
                  value: f.date(transfer.completionDate),
                  hint: t.transfer.completionHint,
                },
                {
                  label: t.transfer.consideration,
                  value: f.money(transfer.consideration, transfer.currency),
                },
                {
                  label: t.transfer.deedFile,
                  value: (
                    <span className="flex flex-col gap-1">
                      <a
                        href={`/api/v1/documents/${transfer.deed.id}/content`}
                        className={`${linkClass} inline-flex items-center gap-1.5`}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden /> {transfer.deed.fileName}
                      </a>
                      <Hash value={transfer.deed.sha256} keep={8} label={t.common.copyFingerprint} />
                    </span>
                  ),
                },
                {
                  label: t.transfer.initiatedBy,
                  value: `${transfer.initiatedBy.name}, ${transfer.initiatedBy.organizationName}`,
                  hint: f.dateTime(transfer.createdAt),
                },
              ]}
            />
          </Card>

          <Card>
            <CardHeader
              icon={UserCheck}
              title={t.transfer.approvalsTitle}
              description={
                transfer.approvalsRequired === 1
                  ? t.transfer.approvalsOne
                  : t.transfer.approvalsMany(f.count(transfer.approvalsRequired))
              }
            />
            <ol className="divide-y divide-stone-100">
              {transfer.approvals.map((approval, index) => (
                <li
                  key={approval.txHash}
                  className="flex flex-wrap items-start justify-between gap-3 px-5 py-3 text-sm"
                >
                  <div className="flex items-start gap-3">
                    <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                    <div>
                      <p className="font-medium text-stone-900">
                        {f.count(index + 1)}. {approval.approverName}
                      </p>
                      <p className="text-xs text-stone-500">{f.dateTime(approval.createdAt)}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-0.5 text-xs text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      {t.common.signer} <Hash value={approval.approverAddress} keep={4} />
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {t.common.tx} <Hash value={approval.txHash} keep={4} label={t.common.copyTransaction} />
                    </span>
                  </div>
                </li>
              ))}
              {transfer.status === 'PENDING' &&
                Array.from({ length: approvalsLeft }, (_, index) => (
                  <li
                    key={`open-${index}`}
                    className="flex items-center gap-3 px-5 py-3 text-sm text-stone-500"
                  >
                    <CircleDashed className="h-4 w-4 shrink-0" aria-hidden />
                    {f.count(transfer.approvals.length + index + 1)}. {t.transfer.awaitingRegistrar}
                  </li>
                ))}
              {transfer.approvals.length === 0 && transfer.status !== 'PENDING' && (
                <li className="px-5 py-3 text-sm text-stone-500">{t.transfer.noApprovals}</li>
              )}
            </ol>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          {showActions && (
            <TransferActions
              transferId={transfer.id}
              canApprove={actions.canApprove}
              canFinalize={actions.canFinalize}
              canCancel={actions.canCancel}
              approvalsLeft={approvalsLeft}
            />
          )}
          {actions.approvedByMe && transfer.status === 'PENDING' && (
            <Alert tone="info">{t.transfer.approvedByYou}</Alert>
          )}

          <Card>
            <CardHeader icon={FingerprintPattern} title={t.transfer.ledgerTitle} />
            <DetailList
              items={[
                { label: t.transfer.ledgerTransferId, value: `#${transfer.onchainId}` },
                {
                  label: t.transfer.initiation,
                  value: <Hash value={transfer.initiatedTxHash} keep={6} label={t.common.copyTransaction} />,
                },
                {
                  label: transfer.status === 'CANCELLED' ? t.transfer.cancellation : t.transfer.completion,
                  value: <Hash value={transfer.closingTxHash} keep={6} label={t.common.copyTransaction} />,
                },
                { label: t.transfer.recorded, value: f.dateTime(transfer.closedAt) },
              ]}
            />
          </Card>
          <LegalNotice />
        </div>
      </div>
    </>
  );
}

type StepState = 'done' | 'current' | 'upcoming' | 'cancelled';

const STEP_ICONS: Record<StepState, { icon: LucideIcon; className: string }> = {
  done: { icon: CircleCheck, className: 'text-emerald-600' },
  current: { icon: CircleDot, className: 'text-amber-600' },
  upcoming: { icon: CircleDashed, className: 'text-stone-400' },
  cancelled: { icon: CircleX, className: 'text-stone-500' },
};

function Progress({ transfer, t, f }: { transfer: Transfer; t: Dictionary; f: Formatter }) {
  const approvals = transfer.approvals.length;
  const steps: { label: string; detail: string; state: StepState }[] = [
    {
      label: t.transfer.stepInitiated,
      detail: t.transfer.stepInitiatedDetail(f.date(transfer.createdAt), transfer.initiatedBy.name),
      state: 'done',
    },
    {
      label: t.transfer.stepApprovals,
      detail: t.transfer.stepApprovalsDetail(f.count(approvals), f.count(transfer.approvalsRequired)),
      state:
        transfer.status === 'PENDING'
          ? 'current'
          : approvals >= transfer.approvalsRequired
            ? 'done'
            : 'upcoming',
    },
    transfer.status === 'CANCELLED'
      ? { label: t.transfer.stepCancelled, detail: f.date(transfer.closedAt), state: 'cancelled' }
      : {
          label: t.transfer.stepRecorded,
          detail: transfer.status === 'COMPLETED' ? f.date(transfer.closedAt) : t.transfer.afterLastApproval,
          state: transfer.status === 'COMPLETED' ? 'done' : 'upcoming',
        },
  ];

  return (
    <Card>
      <ol
        aria-label={t.transfer.progress}
        className="grid divide-y divide-stone-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        {steps.map((step) => {
          const { icon: Icon, className } = STEP_ICONS[step.state];
          return (
            <li
              key={step.label}
              className="flex items-start gap-3 px-5 py-4"
              aria-current={step.state === 'current' ? 'step' : undefined}
            >
              <Icon className={cx('mt-0.5 h-5 w-5 shrink-0', className)} aria-hidden />
              <div>
                <p
                  className={cx(
                    'text-sm font-medium',
                    step.state === 'upcoming' ? 'text-stone-500' : 'text-stone-900',
                  )}
                >
                  {step.label}
                </p>
                <p className="text-xs text-stone-500">{step.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
