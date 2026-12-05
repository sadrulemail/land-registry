import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/format';
import type { Transfer } from '@/lib/types';
import { TransferStatusBadge, cx } from './ui';

/** Approvals given against approvals required, as a row of segments plus "1/2". */
export function ApprovalMeter({ count, required }: { count: number; required: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-stone-600 tabular-nums">
      <span className="flex gap-0.5" aria-hidden>
        {Array.from({ length: required }, (_, index) => (
          <span
            key={index}
            className={cx('h-1.5 w-4 rounded-full', index < count ? 'bg-brand-600' : 'bg-stone-200')}
          />
        ))}
      </span>
      <span>
        {count}/{required}
        <span className="sr-only"> approvals</span>
      </span>
    </span>
  );
}

export function PartyFlow({ from, to }: { from: string; to: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span className="truncate">{from}</span>
      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-label="to" />
      <span className="truncate">{to}</span>
    </span>
  );
}

/** A transfer as one line of a list: who to whom, and where it stands. */
export function TransferListItem({
  transfer,
  showParcel = true,
}: {
  transfer: Transfer;
  showParcel?: boolean;
}) {
  return (
    <li>
      <Link
        href={`/transfers/${transfer.id}`}
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-5 py-3 hover:bg-stone-50"
      >
        <div className="min-w-0">
          <p className="text-sm font-medium text-stone-900">
            Transfer #{transfer.onchainId}
            {showParcel && (
              <span className="font-normal text-stone-500">
                {' '}
                · {transfer.parcel.jurisdiction} {transfer.parcel.titleNumber}
              </span>
            )}
          </p>
          <p className="mt-0.5 flex text-sm text-stone-600">
            <PartyFlow from={transfer.from.displayName} to={transfer.to.displayName} />
          </p>
        </div>
        <div className="flex items-center gap-3">
          {transfer.status === 'PENDING' ? (
            <ApprovalMeter count={transfer.approvals.length} required={transfer.approvalsRequired} />
          ) : (
            // A completed transfer is dated by its legal completion date; a cancelled one by when it was cancelled.
            <span className="text-xs text-stone-500">
              {transfer.status === 'COMPLETED'
                ? `Completed ${formatDate(transfer.completionDate)}`
                : `Cancelled ${formatDate(transfer.closedAt)}`}
            </span>
          )}
          <TransferStatusBadge status={transfer.status} />
        </div>
      </Link>
    </li>
  );
}
