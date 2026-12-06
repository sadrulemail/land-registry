import { Anchor, ScrollText, Search } from 'lucide-react';
import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { Forbidden } from '@/components/forbidden';
import { Hash } from '@/components/hash';
import {
  Badge,
  type BadgeTone,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Select,
  Table,
  Td,
  Th,
} from '@/components/ui';
import { humanize, shortHash } from '@/lib/format';
import { getI18n } from '@/lib/i18n/server';
import { firstParam, isUuid, pageParam, withQuery } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  type AuditCheckpoint,
  type AuditEntry,
  type Page,
} from '@/lib/types';
import { RecordCheckpointButton, VerifyAuditPanel } from './audit-panels';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.audit.title };
}

const PAGE_SIZE = 50;

function actionTone(action: string): BadgeTone {
  if (/CANCELLED|ERASED|DEACTIVATED/.test(action)) return 'red';
  if (/APPROVED|COMPLETED/.test(action)) return 'blue';
  if (action === 'AUDIT_CHECKPOINT_RECORDED') return 'violet';
  if (action === 'USER_SIGNED_IN') return 'neutral';
  return 'green';
}

function entityHref(type: string, id: string): string | null {
  if (!isUuid(id)) return null;
  if (type === 'PARCEL') return `/parcels/${id}`;
  if (type === 'TRANSFER') return `/transfers/${id}`;
  if (type === 'PARTY') return `/parties/${id}`;
  if (type === 'DOCUMENT') return null;
  return null;
}

export default async function AuditPage({ searchParams }: PageProps<'/audit'>) {
  const me = await requireMe();
  if (!can(me.role, 'audit.read')) return <Forbidden />;
  const { t, f } = await getI18n();
  // Entries written by a newer API may carry names this build does not know yet.
  const actionName = (value: string) =>
    (t.enums.auditAction as Readonly<Record<string, string>>)[value] ?? humanize(value);
  const entityName = (value: string) =>
    (t.enums.auditEntity as Readonly<Record<string, string>>)[value] ?? humanize(value);

  const params = await searchParams;
  const entityType = AUDIT_ENTITY_TYPES.find(
    (value) => value === firstParam(params.entityType)?.toUpperCase(),
  );
  const action = AUDIT_ACTIONS.find((value) => value === firstParam(params.action)?.toUpperCase());
  const entityId = firstParam(params.entityId)?.slice(0, 100);
  const page = pageParam(params.page);
  const filters = { entityType, action, entityId };

  const [entries, checkpoints] = await Promise.all([
    apiGet<Page<AuditEntry>>(withQuery('/audit', { ...filters, page, pageSize: PAGE_SIZE })),
    apiGet<AuditCheckpoint[]>('/audit/checkpoints'),
  ]);
  const filtered = Boolean(entityType || action || entityId);

  return (
    <>
      <PageHeader title={t.audit.title} description={t.audit.description} />

      <div className="grid gap-6 lg:grid-cols-2">
        <VerifyAuditPanel />
        <Card>
          <CardHeader
            icon={Anchor}
            title={t.audit.checkpointsTitle}
            description={t.audit.checkpointsDescription}
            action={can(me.role, 'audit.checkpoint') ? <RecordCheckpointButton /> : undefined}
          />
          {checkpoints.length === 0 ? (
            <EmptyState icon={Anchor} title={t.audit.noCheckpoints} />
          ) : (
            <ul className="max-h-64 divide-y divide-stone-100 overflow-y-auto">
              {checkpoints.slice(0, 10).map((checkpoint) => (
                <li
                  key={checkpoint.txHash}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-sm"
                >
                  <span>
                    <span className="font-medium text-stone-900">
                      {t.audit.upToEntry(f.count(checkpoint.entrySeq))}
                    </span>
                    <span className="block text-xs text-stone-500">{f.dateTime(checkpoint.createdAt)}</span>
                  </span>
                  <span className="flex flex-col items-end text-xs text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      {t.audit.head} <Hash value={checkpoint.headHash} keep={4} />
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {t.common.tx}{' '}
                      <Hash value={checkpoint.txHash} keep={4} label={t.common.copyTransaction} />
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <Form
          action="/audit"
          className="flex flex-wrap items-center gap-2 border-b border-stone-100 px-5 py-4"
        >
          <label htmlFor="entityType" className="sr-only">
            {t.audit.recordType}
          </label>
          <Select id="entityType" name="entityType" defaultValue={entityType ?? ''} className="sm:max-w-44">
            <option value="">{t.audit.allRecordTypes}</option>
            {AUDIT_ENTITY_TYPES.map((value) => (
              <option key={value} value={value}>
                {t.enums.auditEntity[value]}
              </option>
            ))}
          </Select>
          <label htmlFor="action" className="sr-only">
            {t.audit.action}
          </label>
          <Select id="action" name="action" defaultValue={action ?? ''} className="sm:max-w-56">
            <option value="">{t.audit.allActions}</option>
            {AUDIT_ACTIONS.map((value) => (
              <option key={value} value={value}>
                {t.enums.auditAction[value]}
              </option>
            ))}
          </Select>
          <label htmlFor="entityId" className="sr-only">
            {t.audit.recordId}
          </label>
          <Input
            id="entityId"
            name="entityId"
            defaultValue={entityId}
            maxLength={100}
            placeholder={t.audit.recordId}
            className="font-mono text-[13px] sm:max-w-xs"
          />
          <Button type="submit" variant="secondary">
            <Search className="h-4 w-4" aria-hidden /> {t.common.filter}
          </Button>
          {filtered && (
            <ButtonLink href="/audit" variant="ghost">
              {t.common.clear}
            </ButtonLink>
          )}
        </Form>

        {entries.items.length === 0 ? (
          <EmptyState icon={ScrollText} title={filtered ? t.audit.noMatch : t.audit.empty} />
        ) : (
          <Table caption={t.audit.caption} minWidth="min-w-[860px]">
            <thead>
              <tr>
                <Th>{t.audit.colEntry}</Th>
                <Th>{t.audit.colWhen}</Th>
                <Th>{t.audit.colActor}</Th>
                <Th>{t.audit.colAction}</Th>
                <Th>{t.audit.colRecord}</Th>
                <Th>{t.audit.colChain}</Th>
              </tr>
            </thead>
            <tbody>
              {entries.items.map((entry) => {
                const href = entityHref(entry.entityType, entry.entityId);
                const hasDetails = Object.keys(entry.details).length > 0;
                return (
                  <tr key={entry.seq}>
                    <Td className="font-mono text-[13px] text-stone-600">#{entry.seq}</Td>
                    <Td className="whitespace-nowrap text-stone-700">{f.dateTime(entry.occurredAt)}</Td>
                    <Td className="text-stone-700">
                      {entry.actorEmail ?? <span className="text-stone-400">{t.common.system}</span>}
                    </Td>
                    <Td>
                      <Badge tone={actionTone(entry.action)}>{actionName(entry.action)}</Badge>
                      {hasDetails && (
                        <details className="mt-1.5">
                          <summary className="cursor-pointer text-xs text-stone-500 hover:text-stone-800">
                            {t.common.details}
                          </summary>
                          <pre className="mt-1 max-w-sm overflow-x-auto rounded-md bg-stone-50 p-2 font-mono text-[11px] text-stone-700">
                            {JSON.stringify(entry.details, null, 2)}
                          </pre>
                        </details>
                      )}
                    </Td>
                    <Td>
                      <p className="text-stone-700">{entityName(entry.entityType)}</p>
                      {href ? (
                        <Link
                          href={href}
                          className="font-mono text-xs text-brand-700 hover:underline"
                          title={entry.entityId}
                        >
                          {shortHash(entry.entityId, 6)}
                        </Link>
                      ) : (
                        <span className="font-mono text-xs text-stone-500" title={entry.entityId}>
                          {shortHash(entry.entityId, 6)}
                        </span>
                      )}
                    </Td>
                    <Td>
                      <Hash value={entry.hash} keep={4} label={t.audit.copyEntryHash} />
                      <p
                        className="mt-0.5 font-mono text-[11px] text-stone-400"
                        title={t.audit.previous(entry.prevHash)}
                      >
                        ← {shortHash(entry.prevHash, 4)}
                      </p>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        <Pagination
          page={entries.page}
          pageSize={entries.pageSize}
          total={entries.total}
          href={(target) => withQuery('/audit', { ...filters, page: target })}
          t={t}
          f={f}
        />
      </Card>
    </>
  );
}
