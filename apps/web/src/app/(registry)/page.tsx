import { ArrowRightLeft, FileSearch, LandPlot, Plus, ScrollText, Server, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Hash } from '@/components/hash';
import { LegalNotice } from '@/components/legal-notice';
import { TransferListItem } from '@/components/transfer-summary';
import {
  Alert,
  ButtonLink,
  Card,
  CardHeader,
  CheckMark,
  DetailList,
  EmptyState,
  PageHeader,
  RoleBadge,
  Stat,
  linkClass,
} from '@/components/ui';
import { formatCount, formatDateTime } from '@/lib/format';
import { ROLE_DESCRIPTIONS, can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Health, Page, Parcel, Party, Transfer } from '@/lib/types';

export const metadata: Metadata = { title: 'Overview' };

export default async function OverviewPage() {
  const me = await requireMe();
  const [parcels, pending, completed, parties, health] = await Promise.all([
    apiGet<Page<Parcel>>('/parcels?pageSize=1'),
    apiGet<Page<Transfer>>('/transfers?status=PENDING&pageSize=5'),
    apiGet<Page<Transfer>>('/transfers?status=COMPLETED&pageSize=5'),
    apiGet<Page<Party>>('/parties?pageSize=1'),
    apiGet<Health>('/health', { accept: [503] }),
  ]);

  return (
    <>
      <PageHeader
        eyebrow={me.organizationName}
        title={`Welcome, ${me.name.split(' ')[0]}`}
        description={ROLE_DESCRIPTIONS[me.role]}
        actions={
          <>
            {can(me.role, 'parcel.register') && (
              <ButtonLink href="/parcels/new">
                <Plus className="h-4 w-4" aria-hidden /> Register parcel
              </ButtonLink>
            )}
            {can(me.role, 'transfer.initiate') && (
              <ButtonLink href="/transfers/new">
                <ArrowRightLeft className="h-4 w-4" aria-hidden /> Initiate transfer
              </ButtonLink>
            )}
            <ButtonLink href="/verify" variant="secondary">
              <FileSearch className="h-4 w-4" aria-hidden /> Verify a document
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={LandPlot} label="Parcels on the register" value={formatCount(parcels.total)} />
        <Stat
          icon={ArrowRightLeft}
          label="Transfers pending"
          value={formatCount(pending.total)}
          hint="Waiting for registrar approval"
        />
        <Stat icon={ScrollText} label="Transfers completed" value={formatCount(completed.total)} />
        <Stat icon={Users} label="Parties on record" value={formatCount(parties.total)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader
              icon={ArrowRightLeft}
              title="Awaiting approval"
              description="Pending transfers, newest first."
              action={
                pending.total > pending.items.length ? (
                  <Link href="/transfers?status=PENDING" className={`${linkClass} text-sm`}>
                    View all {formatCount(pending.total)}
                  </Link>
                ) : undefined
              }
            />
            {pending.items.length > 0 ? (
              <ul className="divide-y divide-stone-100">
                {pending.items.map((transfer) => (
                  <TransferListItem key={transfer.id} transfer={transfer} />
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={ArrowRightLeft}
                title="Nothing is waiting"
                description="No transfer is pending approval."
              />
            )}
          </Card>

          <Card>
            <CardHeader
              icon={ScrollText}
              title="Recently completed"
              description="Transfers recorded on the ledger."
            />
            {completed.items.length > 0 ? (
              <ul className="divide-y divide-stone-100">
                {completed.items.map((transfer) => (
                  <TransferListItem key={transfer.id} transfer={transfer} />
                ))}
              </ul>
            ) : (
              <EmptyState icon={ScrollText} title="No completed transfers yet" />
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader
              icon={Server}
              title="Ledger and registry"
              description={`Checked ${formatDateTime(health.checkedAt)}`}
            />
            {health.status === 'degraded' && (
              <Alert tone="warning" className="mx-5 mt-4">
                Some services are unavailable. Records can be read, but changes may fail until they recover.
              </Alert>
            )}
            <DetailList
              items={[
                {
                  label: 'Registry database',
                  value: (
                    <CheckMark
                      ok={health.database === 'up'}
                      label={health.database === 'up' ? 'Up' : 'Down'}
                    />
                  ),
                },
                {
                  label: 'Ledger',
                  value: (
                    <CheckMark
                      ok={health.ledger.status === 'up'}
                      label={health.ledger.status === 'up' ? 'Up' : 'Down'}
                    />
                  ),
                },
                { label: 'Chain id', value: health.ledger.chainId },
                {
                  label: 'Registry contract',
                  value: <Hash value={health.ledger.contractAddress} keep={4} />,
                },
                {
                  label: 'Latest block',
                  value: health.ledger.blockNumber === null ? '—' : formatCount(health.ledger.blockNumber),
                },
              ]}
            />
          </Card>

          <Card>
            <CardHeader title="Your account" />
            <DetailList
              items={[
                { label: 'Role', value: <RoleBadge role={me.role} /> },
                { label: 'Organisation', value: me.organizationName },
                {
                  label: 'Signing account',
                  value: me.signerAddress ? <Hash value={me.signerAddress} keep={4} /> : 'None',
                  hint: me.signerAddress
                    ? 'Ledger transactions you make are signed with this account.'
                    : 'Your role reads the registry; it does not sign ledger transactions.',
                },
              ]}
            />
          </Card>

          <LegalNotice />
        </div>
      </div>
    </>
  );
}
