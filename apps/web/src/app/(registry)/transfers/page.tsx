import { ArrowRightLeft, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ApprovalMeter, PartyFlow } from '@/components/transfer-summary';
import {
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
  Pagination,
  Table,
  Td,
  Th,
  TransferStatusBadge,
  cx,
} from '@/components/ui';
import { formatDate, formatMoney, humanize } from '@/lib/format';
import { firstParam, pageParam, withQuery } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import { type Page, TRANSFER_STATUSES, type Transfer, type TransferStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Transfers' };

const PAGE_SIZE = 20;

function statusParam(value: string | undefined): TransferStatus | undefined {
  return TRANSFER_STATUSES.find((status) => status === value?.toUpperCase());
}

export default async function TransfersPage({ searchParams }: PageProps<'/transfers'>) {
  const me = await requireMe();
  const params = await searchParams;
  const status = statusParam(firstParam(params.status));
  const page = pageParam(params.page);
  const result = await apiGet<Page<Transfer>>(withQuery('/transfers', { status, page, pageSize: PAGE_SIZE }));

  const tabs: { label: string; value?: TransferStatus }[] = [
    { label: 'All' },
    ...TRANSFER_STATUSES.map((value) => ({ label: humanize(value), value })),
  ];

  return (
    <>
      <PageHeader
        title="Transfers"
        description="Changes of ownership. A conveyancer initiates a transfer against an executed deed; independent registrars approve it before the ledger records the new owner."
        actions={
          can(me.role, 'transfer.initiate') && (
            <ButtonLink href="/transfers/new">
              <Plus className="h-4 w-4" aria-hidden /> Initiate transfer
            </ButtonLink>
          )
        }
      />

      <Card>
        <nav
          aria-label="Filter by status"
          className="flex gap-1 overflow-x-auto border-b border-stone-100 px-3"
        >
          {tabs.map((tab) => {
            const active = tab.value === status;
            return (
              <Link
                key={tab.label}
                href={withQuery('/transfers', { status: tab.value })}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  '-mb-px border-b-2 px-3 py-3 text-sm whitespace-nowrap',
                  active
                    ? 'border-brand-700 font-medium text-stone-900'
                    : 'border-transparent text-stone-500 hover:text-stone-900',
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {result.items.length === 0 ? (
          <EmptyState
            icon={ArrowRightLeft}
            title={status ? `No ${humanize(status).toLowerCase()} transfers` : 'No transfers yet'}
          />
        ) : (
          <Table caption="Transfers">
            <thead>
              <tr>
                <Th>Transfer</Th>
                <Th>Parcel</Th>
                <Th>From → to</Th>
                <Th>Completion</Th>
                <Th className="text-right">Consideration</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((transfer) => (
                <tr key={transfer.id} className="hover:bg-stone-50/70">
                  <Td>
                    <Link
                      href={`/transfers/${transfer.id}`}
                      className="font-medium whitespace-nowrap text-stone-900 hover:text-brand-700 hover:underline"
                    >
                      #{transfer.onchainId}
                    </Link>
                    <p className="text-xs whitespace-nowrap text-stone-500">
                      {transfer.initiatedBy.organizationName}
                    </p>
                  </Td>
                  <Td>
                    <p className="text-stone-900">{transfer.parcel.titleNumber}</p>
                    <p className="text-xs text-stone-500">{transfer.parcel.jurisdiction}</p>
                  </Td>
                  <Td className="max-w-xs text-stone-700">
                    <PartyFlow from={transfer.from.displayName} to={transfer.to.displayName} />
                  </Td>
                  <Td className="whitespace-nowrap text-stone-700">{formatDate(transfer.completionDate)}</Td>
                  <Td className="text-right whitespace-nowrap text-stone-700 tabular-nums">
                    {formatMoney(transfer.consideration, transfer.currency)}
                  </Td>
                  <Td>
                    <div className="flex flex-col items-start gap-1.5">
                      <TransferStatusBadge status={transfer.status} />
                      {transfer.status === 'PENDING' && (
                        <ApprovalMeter
                          count={transfer.approvals.length}
                          required={transfer.approvalsRequired}
                        />
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination
          page={result.page}
          pageSize={result.pageSize}
          total={result.total}
          href={(target) => withQuery('/transfers', { status, page: target })}
        />
      </Card>
    </>
  );
}
