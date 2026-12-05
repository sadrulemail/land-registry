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
import { formatCount, formatDateTime, humanize, shortHash } from '@/lib/format';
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

export const metadata: Metadata = { title: 'Audit log' };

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
  return null;
}

export default async function AuditPage({ searchParams }: PageProps<'/audit'>) {
  const me = await requireMe();
  if (!can(me.role, 'audit.read')) return <Forbidden what="the audit log" />;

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
      <PageHeader
        title="Audit log"
        description="Every change made through the registry, in order. Each entry carries the hash of the one before it, so editing or removing an entry breaks the chain; checkpoints anchor the chain's latest hash on the ledger."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <VerifyAuditPanel />
        <Card>
          <CardHeader
            icon={Anchor}
            title="Ledger checkpoints"
            description="The audit chain's head, anchored on the ledger."
            action={can(me.role, 'audit.checkpoint') ? <RecordCheckpointButton /> : undefined}
          />
          {checkpoints.length === 0 ? (
            <EmptyState icon={Anchor} title="No checkpoints yet" />
          ) : (
            <ul className="max-h-64 divide-y divide-stone-100 overflow-y-auto">
              {checkpoints.slice(0, 10).map((checkpoint) => (
                <li
                  key={checkpoint.txHash}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-sm"
                >
                  <span>
                    <span className="font-medium text-stone-900">
                      Up to entry {formatCount(checkpoint.entrySeq)}
                    </span>
                    <span className="block text-xs text-stone-500">
                      {formatDateTime(checkpoint.createdAt)}
                    </span>
                  </span>
                  <span className="flex flex-col items-end text-xs text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      head <Hash value={checkpoint.headHash} keep={4} />
                    </span>
                    <span className="inline-flex items-center gap-1">
                      tx <Hash value={checkpoint.txHash} keep={4} label="Copy transaction" />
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
            Record type
          </label>
          <Select id="entityType" name="entityType" defaultValue={entityType ?? ''} className="sm:max-w-44">
            <option value="">All record types</option>
            {AUDIT_ENTITY_TYPES.map((value) => (
              <option key={value} value={value}>
                {humanize(value)}
              </option>
            ))}
          </Select>
          <label htmlFor="action" className="sr-only">
            Action
          </label>
          <Select id="action" name="action" defaultValue={action ?? ''} className="sm:max-w-56">
            <option value="">All actions</option>
            {AUDIT_ACTIONS.map((value) => (
              <option key={value} value={value}>
                {humanize(value)}
              </option>
            ))}
          </Select>
          <label htmlFor="entityId" className="sr-only">
            Record id
          </label>
          <Input
            id="entityId"
            name="entityId"
            defaultValue={entityId}
            maxLength={100}
            placeholder="Record id"
            className="font-mono text-[13px] sm:max-w-xs"
          />
          <Button type="submit" variant="secondary">
            <Search className="h-4 w-4" aria-hidden /> Filter
          </Button>
          {filtered && (
            <ButtonLink href="/audit" variant="ghost">
              Clear
            </ButtonLink>
          )}
        </Form>

        {entries.items.length === 0 ? (
          <EmptyState icon={ScrollText} title={filtered ? 'No entries match' : 'The audit log is empty'} />
        ) : (
          <Table caption="Audit log entries, newest first">
            <thead>
              <tr>
                <Th>Entry</Th>
                <Th>When</Th>
                <Th>Actor</Th>
                <Th>Action</Th>
                <Th>Record</Th>
                <Th>Chain</Th>
              </tr>
            </thead>
            <tbody>
              {entries.items.map((entry) => {
                const href = entityHref(entry.entityType, entry.entityId);
                const hasDetails = Object.keys(entry.details).length > 0;
                return (
                  <tr key={entry.seq}>
                    <Td className="font-mono text-[13px] text-stone-600">#{entry.seq}</Td>
                    <Td className="whitespace-nowrap text-stone-700">{formatDateTime(entry.occurredAt)}</Td>
                    <Td className="text-stone-700">
                      {entry.actorEmail ?? <span className="text-stone-400">System</span>}
                    </Td>
                    <Td>
                      <Badge tone={actionTone(entry.action)}>{humanize(entry.action)}</Badge>
                      {hasDetails && (
                        <details className="mt-1.5">
                          <summary className="cursor-pointer text-xs text-stone-500 hover:text-stone-800">
                            Details
                          </summary>
                          <pre className="mt-1 max-w-sm overflow-x-auto rounded-md bg-stone-50 p-2 font-mono text-[11px] text-stone-700">
                            {JSON.stringify(entry.details, null, 2)}
                          </pre>
                        </details>
                      )}
                    </Td>
                    <Td>
                      <p className="text-stone-700">{humanize(entry.entityType)}</p>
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
                      <Hash value={entry.hash} keep={4} label="Copy entry hash" />
                      <p
                        className="mt-0.5 font-mono text-[11px] text-stone-400"
                        title={`Previous: ${entry.prevHash}`}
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
        />
      </Card>
    </>
  );
}
