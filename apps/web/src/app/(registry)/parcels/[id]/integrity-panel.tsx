'use client';

import { ShieldCheck } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Alert, Button, Card, CardBody, CardHeader, CheckMark, FormError } from '@/components/ui';
import { api, errorMessage } from '@/lib/client-api';
import { formatCount, formatDateTime } from '@/lib/format';
import type { IntegrityCheck, IntegrityReport } from '@/lib/types';

/** Re-checks the parcel and its stored files against the ledger, on demand. */
export function IntegrityPanel({ parcelId }: { parcelId: string }) {
  const [report, setReport] = useState<IntegrityReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    setError(null);
    startTransition(async () => {
      try {
        setReport(await api<IntegrityReport>(`/parcels/${parcelId}/integrity`));
      } catch (caught) {
        setError(errorMessage(caught));
      }
    });
  }

  return (
    <Card>
      <CardHeader
        icon={ShieldCheck}
        title="Integrity check"
        action={
          <Button size="sm" variant="secondary" onClick={run} loading={pending}>
            {report ? 'Run again' : 'Run check'}
          </Button>
        }
      />
      <CardBody className="space-y-4">
        {!report && (
          <p className="text-sm text-stone-600">
            Recomputes this parcel&apos;s details hash and every stored file&apos;s SHA-256, and compares them
            with the ledger.
          </p>
        )}
        <FormError message={error} />
        {report && (
          <div aria-live="polite" className="space-y-4">
            <Alert
              tone={report.ok ? 'success' : 'error'}
              title={report.ok ? 'Everything matches the ledger' : 'Differences found'}
            >
              Compared with block {formatCount(report.blockNumber)} at {formatDateTime(report.checkedAt)}.
            </Alert>
            <CheckList checks={report.checks} />
            {report.documents.map((document) => (
              <div key={document.documentId}>
                <p className="mb-1 truncate text-xs font-semibold text-stone-500" title={document.fileName}>
                  {document.fileName}
                </p>
                <CheckList checks={document.checks} />
              </div>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function CheckList({ checks }: { checks: IntegrityCheck[] }) {
  return (
    <ul className="space-y-2 text-sm">
      {checks.map((check) => (
        <li key={check.name}>
          <div className="flex items-start justify-between gap-3">
            <span className="text-stone-700">{check.name}</span>
            <CheckMark ok={check.ok} label={check.ok ? 'OK' : 'Mismatch'} />
          </div>
          {!check.ok && (
            <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 rounded-md bg-red-50 px-2.5 py-1.5 font-mono text-[11px] text-red-900">
              <dt>ledger</dt>
              <dd className="break-all">{check.expected}</dd>
              <dt>registry</dt>
              <dd className="break-all">{check.actual}</dd>
            </dl>
          )}
        </li>
      ))}
    </ul>
  );
}
