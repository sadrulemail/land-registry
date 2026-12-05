'use client';

import { Ban, Gavel, Stamp } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Button, Card, CardBody, CardHeader, Field, FormError, Select, Textarea } from '@/components/ui';
import { api } from '@/lib/client-api';
import { humanize } from '@/lib/format';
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
        title="Your decision"
        description="Signed with your ledger key. It cannot be undone."
      />
      <CardBody className="space-y-4">
        {mode === null && (
          <div className="flex flex-wrap gap-2">
            {canApprove && (
              <Button onClick={() => choose('approve')}>
                <Stamp className="h-4 w-4" aria-hidden /> Approve
              </Button>
            )}
            {canFinalize && <Button onClick={() => choose('finalize')}>Finalize</Button>}
            {canCancel && (
              <Button variant="secondary" onClick={() => choose('cancel')}>
                <Ban className="h-4 w-4" aria-hidden /> Cancel transfer
              </Button>
            )}
          </div>
        )}

        {mode === 'approve' && (
          <div className="space-y-3">
            <p className="text-sm text-stone-700">
              {approvalsLeft <= 1
                ? 'Yours is the last approval needed. The ledger will record the new owner as soon as you confirm.'
                : `After yours, ${approvalsLeft - 1} more approval from a different registrar is needed.`}{' '}
              Confirm that you have checked the deed against the register.
            </p>
            <div className="flex gap-2">
              <Button loading={pending} onClick={() => run('approve')}>
                Confirm approval
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => choose(null)}>
                Back
              </Button>
            </div>
          </div>
        )}

        {mode === 'finalize' && (
          <div className="space-y-3">
            <p className="text-sm text-stone-700">
              Every required approval has been given. Finalizing records the new owner on the ledger and
              closes the transfer.
            </p>
            <div className="flex gap-2">
              <Button loading={pending} onClick={() => run('finalize')}>
                Confirm and finalize
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => choose(null)}>
                Back
              </Button>
            </div>
          </div>
        )}

        {mode === 'cancel' && (
          <form onSubmit={cancel} className="space-y-3">
            <Field label="Reason" htmlFor="reason">
              <Select id="reason" name="reason" required defaultValue="">
                <option value="" disabled>
                  Choose…
                </option>
                {CANCEL_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {humanize(reason)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Note"
              htmlFor="note"
              optional
              hint="Kept in the registry, not on the ledger. Do not include personal data."
            >
              <Textarea id="note" name="note" maxLength={500} rows={3} aria-describedby="note-hint" />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" variant="danger" loading={pending}>
                Cancel transfer
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => choose(null)}>
                Back
              </Button>
            </div>
          </form>
        )}

        <FormError message={error} />
      </CardBody>
    </Card>
  );
}
