'use client';

import { ShieldCheck } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Alert, Button, Card, CardBody, CardHeader, CheckMark, FormError } from '@/components/ui';
import { api, errorMessage } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n/client';
import { type Dictionary, checkName } from '@/lib/i18n/dictionaries';
import type { IntegrityCheck, IntegrityReport } from '@/lib/types';

/** Re-checks the parcel and its stored files against the ledger, on demand. */
export function IntegrityPanel({ parcelId }: { parcelId: string }) {
  const { t, f } = useI18n();
  const [report, setReport] = useState<IntegrityReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    setError(null);
    startTransition(async () => {
      try {
        setReport(await api<IntegrityReport>(`/parcels/${parcelId}/integrity`));
      } catch (caught) {
        setError(errorMessage(caught, t));
      }
    });
  }

  return (
    <Card>
      <CardHeader
        icon={ShieldCheck}
        title={t.integrity.title}
        action={
          <Button size="sm" variant="secondary" onClick={run} loading={pending}>
            {report ? t.integrity.runAgain : t.integrity.run}
          </Button>
        }
      />
      <CardBody className="space-y-4">
        {!report && <p className="text-sm text-stone-600">{t.integrity.intro}</p>}
        <FormError message={error} />
        {report && (
          <div aria-live="polite" className="space-y-4">
            <Alert
              tone={report.ok ? 'success' : 'error'}
              title={report.ok ? t.integrity.allMatch : t.integrity.differences}
            >
              {t.integrity.compared(f.count(report.blockNumber), f.dateTime(report.checkedAt))}
            </Alert>
            <CheckList checks={report.checks} t={t} />
            {report.documents.map((document) => (
              <div key={document.documentId}>
                <p className="mb-1 truncate text-xs font-semibold text-stone-500" title={document.fileName}>
                  {document.fileName}
                </p>
                <CheckList checks={document.checks} t={t} />
              </div>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function CheckList({ checks, t }: { checks: IntegrityCheck[]; t: Dictionary }) {
  return (
    <ul className="space-y-2 text-sm">
      {checks.map((check) => (
        <li key={check.name}>
          <div className="flex items-start justify-between gap-3">
            <span className="text-stone-700">{checkName(t, check.name)}</span>
            <CheckMark ok={check.ok} label={check.ok ? t.common.ok : t.common.mismatch} />
          </div>
          {!check.ok && (
            <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 rounded-md bg-red-50 px-2.5 py-1.5 font-mono text-[11px] text-red-900">
              <dt>{t.integrity.ledger}</dt>
              <dd className="break-all">{check.expected}</dd>
              <dt>{t.integrity.registry}</dt>
              <dd className="break-all">{check.actual}</dd>
            </dl>
          )}
        </li>
      ))}
    </ul>
  );
}
