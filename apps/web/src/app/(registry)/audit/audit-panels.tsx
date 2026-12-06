'use client';

import { Anchor, ShieldCheck } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Hash } from '@/components/hash';
import { Alert, Button, Card, CardBody, CardHeader, CheckMark, DetailList, FormError } from '@/components/ui';
import { api, errorMessage } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n/client';
import type { AuditCheckpoint, AuditVerification } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

/** Re-hashes the whole audit chain on the server and compares its head with the latest ledger checkpoint. */
export function VerifyAuditPanel() {
  const { t, f } = useI18n();
  const [result, setResult] = useState<AuditVerification | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function verify() {
    setError(null);
    startTransition(async () => {
      try {
        setResult(await api<AuditVerification>('/audit/verify'));
      } catch (caught) {
        setError(errorMessage(caught, t));
      }
    });
  }

  const checkpoint = result?.ledgerCheckpoint;
  return (
    <Card>
      <CardHeader
        icon={ShieldCheck}
        title={t.audit.verifyTitle}
        description={t.audit.verifyDescription}
        action={
          <Button size="sm" variant="secondary" onClick={verify} loading={pending}>
            {result ? t.audit.verifyAgain : t.audit.verifyNow}
          </Button>
        }
      />
      <CardBody className="space-y-4">
        {!result && !error && <p className="text-sm text-stone-600">{t.audit.verifyIntro}</p>}
        <FormError message={error} />
        {result && (
          <div aria-live="polite" className="space-y-3">
            <Alert
              tone={result.ok ? 'success' : 'error'}
              title={result.ok ? t.audit.intact : t.audit.altered}
            >
              {result.problem
                ? t.audit.problem(f.count(result.problem.seq), result.problem.reason)
                : t.audit.checked(f.count(result.entryCount), f.dateTime(result.checkedAt))}
            </Alert>
            <DetailList
              className="-mx-5"
              items={[
                { label: t.audit.headHash, value: <Hash value={result.head} keep={6} /> },
                {
                  label: t.audit.ledgerCheckpoint,
                  value: checkpoint ? (
                    <CheckMark
                      ok={checkpoint.matches}
                      label={checkpoint.matches ? t.audit.matchesDatabase : t.common.doesNotMatch}
                    />
                  ) : (
                    t.audit.noneRecorded
                  ),
                  hint: checkpoint
                    ? t.audit.checkpointHint(
                        f.count(checkpoint.index),
                        f.count(checkpoint.entryCount),
                        f.dateTime(checkpoint.recordedAt),
                      )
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
  const { t } = useI18n();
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
        {!pending && <Anchor className="h-3.5 w-3.5" aria-hidden />} {t.audit.anchorNow}
      </Button>
      {error && <p className="max-w-56 text-right text-xs text-red-700">{error}</p>}
    </div>
  );
}
