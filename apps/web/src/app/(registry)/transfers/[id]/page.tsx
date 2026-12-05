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
  Card,
  CardHeader,
  DetailList,
  PageHeader,
  TransferStatusBadge,
  cx,
  linkClass,
} from '@/components/ui';
import { formatDate, formatDateTime, formatMoney, humanize, plural } from '@/lib/format';
import { isUuid } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Me, Transfer } from '@/lib/types';
import { TransferActions } from './transfer-actions';

const getTransfer = cache(async (id: string) => {
  if (!isUuid(id)) notFound();
  return apiGet<Transfer>(`/transfers/${id}`);
});

export async function generateMetadata({ params }: PageProps<'/transfers/[id]'>): Promise<Metadata> {
  const transfer = await getTransfer((await params).id);
  return { title: `Transfer #${transfer.onchainId}` };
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
  const [me, transfer] = await Promise.all([requireMe(), getTransfer(id)]);
  const actions = availableActions(me, transfer);
  const approvalsLeft = Math.max(0, transfer.approvalsRequired - transfer.approvals.length);
  const showActions = actions.canApprove || actions.canFinalize || actions.canCancel;

  return (
    <>
      <PageHeader
        back={{ href: '/transfers', label: 'Transfers' }}
        eyebrow={`Transfer #${transfer.onchainId}`}
        title={
          <span className="flex">
            <PartyFlow from={transfer.from.displayName} to={transfer.to.displayName} />
          </span>
        }
        description={
          <>
            <Link href={`/parcels/${transfer.parcel.id}`} className={linkClass}>
              {transfer.parcel.jurisdiction} · {transfer.parcel.titleNumber}
            </Link>{' '}
            — {transfer.parcel.address}
          </>
        }
        actions={<TransferStatusBadge status={transfer.status} />}
      />

      <Progress transfer={transfer} />

      {transfer.status === 'CANCELLED' && (
        <Alert
          tone="info"
          title={`Cancelled — ${humanize(transfer.cancelReason ?? 'OTHER')}`}
          className="mt-6"
        >
          {transfer.cancelNote ?? 'No note was given.'} The parcel stayed with {transfer.from.displayName}.
        </Alert>
      )}
      {transfer.status === 'COMPLETED' && (
        <Alert tone="success" title="Recorded on the ledger" className="mt-6">
          From {formatDate(transfer.completionDate)} the register records {transfer.to.displayName} as owner.
          The ledger recorded the change on {formatDateTime(transfer.closedAt)}.
        </Alert>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader icon={FileText} title="Conveyance" />
            <DetailList
              items={[
                {
                  label: 'From',
                  value: (
                    <Link href={`/parties/${transfer.from.id}`} className={linkClass}>
                      {transfer.from.displayName}
                    </Link>
                  ),
                },
                {
                  label: 'To',
                  value: (
                    <Link href={`/parties/${transfer.to.id}`} className={linkClass}>
                      {transfer.to.displayName}
                    </Link>
                  ),
                },
                {
                  label: 'Completion date',
                  value: formatDate(transfer.completionDate),
                  hint: 'The legal date in the deed.',
                },
                { label: 'Consideration', value: formatMoney(transfer.consideration, transfer.currency) },
                {
                  label: 'Deed',
                  value: (
                    <span className="flex flex-col gap-1">
                      <a
                        href={`/api/v1/documents/${transfer.deed.id}/content`}
                        className={`${linkClass} inline-flex items-center gap-1.5`}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden /> {transfer.deed.fileName}
                      </a>
                      <Hash value={transfer.deed.sha256} keep={8} label="Copy fingerprint" />
                    </span>
                  ),
                },
                {
                  label: 'Initiated by',
                  value: `${transfer.initiatedBy.name}, ${transfer.initiatedBy.organizationName}`,
                  hint: formatDateTime(transfer.createdAt),
                },
              ]}
            />
          </Card>

          <Card>
            <CardHeader
              icon={UserCheck}
              title="Registrar approvals"
              description={
                transfer.approvalsRequired === 1
                  ? 'One registrar approval is needed. The initiator cannot approve.'
                  : `${plural(transfer.approvalsRequired, 'approval')} from different registrars are needed. The initiator cannot approve.`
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
                        {index + 1}. {approval.approverName}
                      </p>
                      <p className="text-xs text-stone-500">{formatDateTime(approval.createdAt)}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-0.5 text-xs text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      signer <Hash value={approval.approverAddress} keep={4} />
                    </span>
                    <span className="inline-flex items-center gap-1">
                      tx <Hash value={approval.txHash} keep={4} label="Copy transaction" />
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
                    {transfer.approvals.length + index + 1}. Awaiting a registrar
                  </li>
                ))}
              {transfer.approvals.length === 0 && transfer.status !== 'PENDING' && (
                <li className="px-5 py-3 text-sm text-stone-500">No approvals were given.</li>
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
            <Alert tone="info">
              You have approved this transfer. Another registrar must give the remaining approval.
            </Alert>
          )}

          <Card>
            <CardHeader icon={FingerprintPattern} title="Ledger record" />
            <DetailList
              items={[
                { label: 'Ledger transfer id', value: `#${transfer.onchainId}` },
                {
                  label: 'Initiation',
                  value: <Hash value={transfer.initiatedTxHash} keep={6} label="Copy transaction" />,
                },
                {
                  label: transfer.status === 'CANCELLED' ? 'Cancellation' : 'Completion',
                  value: <Hash value={transfer.closingTxHash} keep={6} label="Copy transaction" />,
                },
                { label: 'Recorded', value: formatDateTime(transfer.closedAt) },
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

function Progress({ transfer }: { transfer: Transfer }) {
  const approvals = transfer.approvals.length;
  const steps: { label: string; detail: string; state: StepState }[] = [
    {
      label: 'Initiated',
      detail: `${formatDate(transfer.createdAt)} by ${transfer.initiatedBy.name}`,
      state: 'done',
    },
    {
      label: 'Registrar approvals',
      detail: `${approvals} of ${transfer.approvalsRequired}`,
      state:
        transfer.status === 'PENDING'
          ? 'current'
          : approvals >= transfer.approvalsRequired
            ? 'done'
            : 'upcoming',
    },
    transfer.status === 'CANCELLED'
      ? { label: 'Cancelled', detail: formatDate(transfer.closedAt), state: 'cancelled' }
      : {
          label: 'Recorded on the ledger',
          detail: transfer.status === 'COMPLETED' ? formatDate(transfer.closedAt) : 'After the last approval',
          state: transfer.status === 'COMPLETED' ? 'done' : 'upcoming',
        },
  ];

  return (
    <Card>
      <ol
        aria-label="Progress"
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
