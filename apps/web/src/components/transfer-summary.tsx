import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { Formatter } from '@/lib/format';
import { type Dictionary, partyName } from '@/lib/i18n/dictionaries';
import { plotTitle } from '@/lib/plot';
import type { Transfer } from '@/lib/types';
import { TransferStatusBadge, cx } from './ui';

/** Approvals given against approvals required, as a row of segments plus "1/2". */
export function ApprovalMeter({
  count,
  required,
  t,
  f,
}: {
  count: number;
  required: number;
  t: Dictionary;
  f: Formatter;
}) {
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
        {f.count(count)}/{f.count(required)}
        <span className="sr-only"> {t.common.approvals}</span>
      </span>
    </span>
  );
}

export function PartyFlow({ from, to, toLabel }: { from: string; to: string; toLabel: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span className="truncate">{from}</span>
      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden />
      <span className="sr-only"> {toLabel} </span>
      <span className="truncate">{to}</span>
    </span>
  );
}

/** A transfer as one line of a list: who to whom, and where it stands. */
export function TransferListItem({
  transfer,
  showParcel = true,
  t,
  f,
}: {
  transfer: Transfer;
  showParcel?: boolean;
  t: Dictionary;
  f: Formatter;
}) {
  return (
    <li>
      <Link
        href={`/transfers/${transfer.id}`}
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-5 py-3 hover:bg-stone-50"
      >
        <div className="min-w-0">
          <p className="text-sm font-medium text-stone-900">
            {t.transfers.number(f.digits(transfer.onchainId))}
            {showParcel && (
              <span className="font-normal text-stone-500">
                {' '}
                · {plotTitle(transfer.parcel, t, f)},{' '}
                {t.plot.mouza(transfer.parcel.mouza, f.digits(transfer.parcel.jlNumber))}
              </span>
            )}
          </p>
          <p className="mt-0.5 flex text-sm text-stone-600">
            <PartyFlow
              from={partyName(transfer.from, f.locale)}
              to={partyName(transfer.to, f.locale)}
              toLabel={t.common.to}
            />
          </p>
        </div>
        <div className="flex items-center gap-3">
          {transfer.status === 'PENDING' ? (
            <ApprovalMeter
              count={transfer.approvals.length}
              required={transfer.approvalsRequired}
              t={t}
              f={f}
            />
          ) : (
            // A completed transfer is dated by its legal completion date; a cancelled one by when it was cancelled.
            <span className="text-xs text-stone-500">
              {transfer.status === 'COMPLETED'
                ? t.transfers.completedOn(f.date(transfer.completionDate))
                : t.transfers.cancelledOn(f.date(transfer.closedAt))}
            </span>
          )}
          <TransferStatusBadge status={transfer.status} label={t.enums.transferStatus[transfer.status]} />
        </div>
      </Link>
    </li>
  );
}
