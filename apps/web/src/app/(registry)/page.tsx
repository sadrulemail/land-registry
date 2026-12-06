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
import { isoDate } from '@/lib/format';
import { getI18n } from '@/lib/i18n/server';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Health, Page, Parcel, Party, Transfer } from '@/lib/types';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.nav.overview };
}

export default async function OverviewPage() {
  const me = await requireMe();
  const { t, f } = await getI18n();
  const [parcels, pending, completed, parties, health] = await Promise.all([
    apiGet<Page<Parcel>>('/parcels?pageSize=1'),
    apiGet<Page<Transfer>>('/transfers?status=PENDING&pageSize=5'),
    apiGet<Page<Transfer>>('/transfers?status=COMPLETED&pageSize=5'),
    apiGet<Page<Party>>('/parties?pageSize=1'),
    apiGet<Health>('/health', { accept: [503] }),
  ]);
  const today = isoDate();
  const upDown = (up: boolean) => <CheckMark ok={up} label={up ? t.common.up : t.common.down} />;

  return (
    <>
      <PageHeader
        eyebrow={me.organizationName}
        // The whole name: Bangladeshi names often begin with a prefix such as "Md.", not a given name.
        title={t.overview.welcome(me.name)}
        description={
          <>
            <p>{t.enums.roleDescription[me.role]}</p>
            <p className="mt-1 text-stone-500">{t.overview.today(f.date(today), f.banglaDate(today))}</p>
          </>
        }
        actions={
          <>
            {can(me.role, 'parcel.register') && (
              <ButtonLink href="/parcels/new">
                <Plus className="h-4 w-4" aria-hidden /> {t.overview.registerParcel}
              </ButtonLink>
            )}
            {can(me.role, 'transfer.initiate') && (
              <ButtonLink href="/transfers/new">
                <ArrowRightLeft className="h-4 w-4" aria-hidden /> {t.overview.initiateTransfer}
              </ButtonLink>
            )}
            <ButtonLink href="/verify" variant="secondary">
              <FileSearch className="h-4 w-4" aria-hidden /> {t.common.verifyDocument}
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={LandPlot} label={t.overview.statParcels} value={f.count(parcels.total)} />
        <Stat
          icon={ArrowRightLeft}
          label={t.overview.statPending}
          value={f.count(pending.total)}
          hint={t.overview.statPendingHint}
        />
        <Stat icon={ScrollText} label={t.overview.statCompleted} value={f.count(completed.total)} />
        <Stat icon={Users} label={t.overview.statParties} value={f.count(parties.total)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader
              icon={ArrowRightLeft}
              title={t.overview.awaitingTitle}
              description={t.overview.awaitingDescription}
              action={
                pending.total > pending.items.length ? (
                  <Link href="/transfers?status=PENDING" className={`${linkClass} text-sm`}>
                    {t.overview.viewAll(f.count(pending.total))}
                  </Link>
                ) : undefined
              }
            />
            {pending.items.length > 0 ? (
              <ul className="divide-y divide-stone-100">
                {pending.items.map((transfer) => (
                  <TransferListItem key={transfer.id} transfer={transfer} t={t} f={f} />
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={ArrowRightLeft}
                title={t.overview.nothingWaiting}
                description={t.overview.nothingWaitingText}
              />
            )}
          </Card>

          <Card>
            <CardHeader
              icon={ScrollText}
              title={t.overview.recentTitle}
              description={t.overview.recentDescription}
            />
            {completed.items.length > 0 ? (
              <ul className="divide-y divide-stone-100">
                {completed.items.map((transfer) => (
                  <TransferListItem key={transfer.id} transfer={transfer} t={t} f={f} />
                ))}
              </ul>
            ) : (
              <EmptyState icon={ScrollText} title={t.overview.noCompleted} />
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader
              icon={Server}
              title={t.overview.healthTitle}
              description={t.overview.checkedAt(f.dateTime(health.checkedAt))}
            />
            {health.status === 'degraded' && (
              <Alert tone="warning" className="mx-5 mt-4">
                {t.overview.degraded}
              </Alert>
            )}
            <DetailList
              items={[
                { label: t.overview.database, value: upDown(health.database === 'up') },
                { label: t.overview.ledger, value: upDown(health.ledger.status === 'up') },
                { label: t.overview.chainId, value: String(health.ledger.chainId) },
                {
                  label: t.overview.contract,
                  value: <Hash value={health.ledger.contractAddress} keep={4} />,
                },
                {
                  label: t.overview.latestBlock,
                  value: health.ledger.blockNumber === null ? '—' : f.count(health.ledger.blockNumber),
                },
              ]}
            />
          </Card>

          <Card>
            <CardHeader title={t.overview.accountTitle} />
            <DetailList
              items={[
                {
                  label: t.overview.role,
                  value: <RoleBadge role={me.role} label={t.enums.role[me.role]} />,
                },
                { label: t.overview.organisation, value: me.organizationName },
                {
                  label: t.overview.signingAccount,
                  value: me.signerAddress ? <Hash value={me.signerAddress} keep={4} /> : t.common.none,
                  hint: me.signerAddress ? t.overview.signingHint : t.overview.readOnlyHint,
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
