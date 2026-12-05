'use client';

import { Anchor, ShieldCheck } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Hash } from '@/components/hash';
import { Alert, Button, Card, CardBody, CardHeader, CheckMark, DetailList, FormError } from '@/components/ui';
import { api, errorMessage } from '@/lib/client-api';
import { formatCount, formatDateTime } from '@/lib/format';
import type { AuditCheckpoint, AuditVerification } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

/** Re-hashes the whole audit chain on the server and compares its head with the latest ledger checkpoint. */
export function VerifyAuditPanel() {
  const [result, setResult] = useState<AuditVerification | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function verify() {
    setError(null);
    startTransition(async () => {
      try {
        setResult(await api<AuditVerification>('/audit/verify'));
      } catch (caught) {
        setError(errorMessage(caught));
      }
    });
  }

  const checkpoint = result?.ledgerCheckpoint;
  return (
    <Card>
      <CardHeader
        icon={ShieldCheck}
        title="Chain verification"
        description="Recomputes every entry's hash in order."
        action={
          <Button size="sm" variant="secondary" onClick={verify} loading={pending}>
            {result ? 'Verify again' : 'Verify now'}
          </Button>
        }
      />
      <CardBody className="space-y-4">
        {!result && !error && (
          <p className="text-sm text-stone-600">
            A changed, inserted or removed entry is found at the first place the chain breaks. The result is
            also compared with the most recent checkpoint on the ledger.
          </p>
        )}
        <FormError message={error} />
        {result && (
          <div aria-live="polite" className="space-y-3">
            <Alert
              tone={result.ok ? 'success' : 'error'}
              title={result.ok ? 'The audit log is intact' : 'The audit log has been altered'}
            >
              {result.problem
                ? `Entry ${result.problem.seq}: ${result.problem.reason}`
                : `${formatCount(result.entryCount)} entries checked at ${formatDateTime(result.checkedAt)}.`}
            </Alert>
            <DetailList
              className="-mx-5"
              items={[
                { label: 'Head hash', value: <Hash value={result.head} keep={6} /> },
                {
                  label: 'Ledger checkpoint',
                  value: checkpoint ? (
                    <CheckMark
                      ok={checkpoint.matches}
                      label={checkpoint.matches ? 'Matches the database' : 'Does not match'}
                    />
                  ) : (
                    'None recorded yet'
                  ),
                  hint: checkpoint
                    ? `Checkpoint ${checkpoint.index} covers ${formatCount(checkpoint.entryCount)} entries, recorded ${formatDateTime(checkpoint.recordedAt)}.`
                    : undefined,
                },
              ]}
            />
          </div>
        )}
      </CardBody>
    </Card>
  );
}

/** Anchors the audit chain's current head on the ledger (registrars). */
export function RecordCheckpointButton() {
  const { pending, error, submit } = useSubmit();
  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        size="sm"
        variant="secondary"
        loading={pending}
        onClick={() =>
          submit(async () => {
            await api<AuditCheckpoint>('/audit/checkpoints', { method: 'POST' });
          })
        }
      >
        {!pending && <Anchor className="h-3.5 w-3.5" aria-hidden />} Anchor now
      </Button>
      {error && <p className="max-w-56 text-right text-xs text-red-700">{error}</p>}
    </div>
  );
}
