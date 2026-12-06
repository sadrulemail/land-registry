'use client';

import { Ban, Gavel, Stamp } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Button, Card, CardBody, CardHeader, Field, FormError, Select, Textarea } from '@/components/ui';
import { api } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n/client';
import { CANCEL_REASONS } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

type Mode = 'approve' | 'finalize' | 'cancel';

/**
 * Approve, finalize or cancel a pending transfer. Each is a signed ledger transaction that cannot be
 * undone, so every action asks for a second, explicit confirmation.
 */
export function TransferActions({
  transferId,
  canApprove,
  canFinalize,
  canCancel,
  approvalsLeft,
}: {
  transferId: string;
  canApprove: boolean;
  canFinalize: boolean;
  canCancel: boolean;
  approvalsLeft: number;
}) {
  const { t, f } = useI18n();
  const [mode, setMode] = useState<Mode | null>(null);
  const { pending, error, setError, submit } = useSubmit();

  function choose(next: Mode | null) {
    setError(null);
    setMode(next);
  }

  function run(action: 'approve' | 'finalize') {
    submit(async () => {
      await api(`/transfers/${transferId}/${action}`, { method: 'POST' });
      setMode(null);
    });
  }

  function cancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const note = String(form.get('note') ?? '').trim();
    submit(async () => {
      await api(`/transfers/${transferId}/cancel`, {
        json: { reason: form.get('reason'), ...(note ? { note } : {}) },
      });
      setMode(null);
    });
  }

  return (
    <Card className="border-brand-200 ring-1 ring-brand-100">
      <CardHeader
        icon={Gavel}
        title={t.transfer.decisionTitle}
        description={t.transfer.decisionDescription}
      />
      <CardBody className="space-y-4">
        {mode === null && (
          <div className="flex flex-wrap gap-2">
            {canApprove && (
              <Button onClick={() => choose('approve')}>
                <Stamp className="h-4 w-4" aria-hidden /> {t.transfer.approve}
              </Button>
            )}
            {canFinalize && <Button onClick={() => choose('finalize')}>{t.transfer.finalize}</Button>}
            {canCancel && (
              <Button variant="secondary" onClick={() => choose('cancel')}>
                <Ban className="h-4 w-4" aria-hidden /> {t.transfer.cancelTransfer}
              </Button>
            )}
          </div>
        )}

        {mode === 'approve' && (
          <div className="space-y-3">
            <p className="text-sm text-stone-700">
              {approvalsLeft <= 1
                ? t.transfer.lastApproval
                : t.transfer.moreApprovals(approvalsLeft - 1, f.count(approvalsLeft - 1))}{' '}
              {t.transfer.confirmChecked}
            </p>
            <div className="flex gap-2">
              <Button loading={pending} onClick={() => run('approve')}>
                {t.transfer.confirmApproval}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => choose(null)}>
                {t.common.back}
              </Button>
            </div>
          </div>
        )}

        {mode === 'finalize' && (
          <div className="space-y-3">
            <p className="text-sm text-stone-700">{t.transfer.finalizeText}</p>
            <div className="flex gap-2">
              <Button loading={pending} onClick={() => run('finalize')}>
                {t.transfer.confirmFinalize}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => choose(null)}>
                {t.common.back}
              </Button>
            </div>
          </div>
        )}

        {mode === 'cancel' && (
          <form onSubmit={cancel} className="space-y-3">
            <Field label={t.transfer.reason} htmlFor="reason">
              <Select id="reason" name="reason" required defaultValue="">
                <option value="" disabled>
                  {t.common.choose}
                </option>
                {CANCEL_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {t.enums.cancelReason[reason]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={t.transfer.note}
              htmlFor="note"
              optional={t.common.optional}
              hint={t.transfer.noteHint}
            >
              <Textarea id="note" name="note" maxLength={500} rows={3} aria-describedby="note-hint" />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" variant="danger" loading={pending}>
                {t.transfer.cancelTransfer}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => choose(null)}>
                {t.common.back}
              </Button>
            </div>
          </form>
        )}

        <FormError message={error} />
      </CardBody>
    </Card>
  );
}
