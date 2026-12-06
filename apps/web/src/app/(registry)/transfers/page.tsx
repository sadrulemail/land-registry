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
import { partyName } from '@/lib/i18n/dictionaries';
import { getI18n } from '@/lib/i18n/server';
import { firstParam, pageParam, withQuery } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { districtName, plotTitle } from '@/lib/plot';
import { apiGet, requireMe } from '@/lib/server-api';
import { type Page, TRANSFER_STATUSES, type Transfer, type TransferStatus } from '@/lib/types';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.transfers.title };
}

const PAGE_SIZE = 20;

function statusParam(value: string | undefined): TransferStatus | undefined {
  return TRANSFER_STATUSES.find((status) => status === value?.toUpperCase());
}

export default async function TransfersPage({ searchParams }: PageProps<'/transfers'>) {
  const me = await requireMe();
  const { t, f, locale } = await getI18n();
  const params = await searchParams;
  const status = statusParam(firstParam(params.status));
  const page = pageParam(params.page);
  const result = await apiGet<Page<Transfer>>(withQuery('/transfers', { status, page, pageSize: PAGE_SIZE }));

  const tabs: { label: string; value?: TransferStatus }[] = [
    { label: t.transfers.all },
    ...TRANSFER_STATUSES.map((value) => ({ label: t.enums.transferStatus[value], value })),
  ];

  return (
    <>
      <PageHeader
        title={t.transfers.title}
        description={t.transfers.description}
        actions={
          can(me.role, 'transfer.initiate') && (
            <ButtonLink href="/transfers/new">
              <Plus className="h-4 w-4" aria-hidden /> {t.overview.initiateTransfer}
            </ButtonLink>
          )
        }
      />

      <Card>
        <nav
          aria-label={t.transfers.filterLabel}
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
            title={status ? t.transfers.noneWithStatus(t.enums.transferStatus[status]) : t.transfers.empty}
          />
        ) : (
          <Table caption={t.transfers.caption} minWidth="min-w-[900px]">
            <thead>
              <tr>
                <Th>{t.transfers.colTransfer}</Th>
                <Th>{t.transfers.colParcel}</Th>
                <Th>{t.transfers.colParties}</Th>
                <Th>{t.transfers.colInstrument}</Th>
                <Th>{t.transfers.colCompletion}</Th>
                <Th className="text-right">{t.transfers.colConsideration}</Th>
                <Th>{t.transfers.colStatus}</Th>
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
                      {t.transfers.number(f.digits(transfer.onchainId))}
                    </Link>
                    <p className="text-xs whitespace-nowrap text-stone-500">
                      {transfer.initiatedBy.organizationName}
                    </p>
                  </Td>
                  <Td>
                    <p className="whitespace-nowrap text-stone-900">{plotTitle(transfer.parcel, t, f)}</p>
                    <p className="text-xs text-stone-500">
                      {t.plot.mouza(transfer.parcel.mouza, f.digits(transfer.parcel.jlNumber))},{' '}
                      {districtName(transfer.parcel.districtCode, locale)}
                    </p>
                  </Td>
                  <Td className="max-w-xs text-stone-700">
                    <PartyFlow
                      from={partyName(transfer.from, locale)}
                      to={partyName(transfer.to, locale)}
                      toLabel={t.common.to}
                    />
                  </Td>
                  <Td className="text-stone-700">
                    {t.enums.instrumentType[transfer.instrumentType]}
                    {transfer.instrumentNumber && transfer.instrumentYear && (
                      <p className="text-xs whitespace-nowrap text-stone-500">
                        {f.digits(transfer.instrumentNumber)}/{f.digits(transfer.instrumentYear)}
                      </p>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-stone-700">{f.date(transfer.completionDate)}</Td>
                  <Td className="text-right whitespace-nowrap text-stone-700 tabular-nums">
                    {f.money(transfer.consideration, transfer.currency)}
                  </Td>
                  <Td>
                    <div className="flex flex-col items-start gap-1.5">
                      <TransferStatusBadge
                        status={transfer.status}
                        label={t.enums.transferStatus[transfer.status]}
                      />
                      {transfer.status === 'PENDING' && (
                        <ApprovalMeter
                          count={transfer.approvals.length}
                          required={transfer.approvalsRequired}
                          t={t}
                          f={f}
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
          t={t}
          f={f}
        />
      </Card>
    </>
  );
}
