'use client';

import { Eraser } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Button, FormError, Input } from '@/components/ui';
import { api } from '@/lib/client-api';
import { useSubmit } from '@/lib/use-submit';

const CONFIRMATION = 'ERASE';

/** Erases a party's personal data after the administrator types a confirmation word. Cannot be undone. */
export function EraseParty({ partyId }: { partyId: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const { pending, error, submit } = useSubmit();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submit(async () => {
      await api(`/parties/${partyId}/erase`, { method: 'POST' });
      setOpen(false);
    });
  }

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Eraser className="h-4 w-4" aria-hidden /> Erase personal data
      </Button>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="w-full max-w-sm space-y-2 rounded-lg border border-red-200 bg-red-50 p-4"
    >
      <p className="text-sm text-red-900">
        The name and contact details are removed for good; the ledger reference and history stay. Type{' '}
        <strong>{CONFIRMATION}</strong> to confirm.
      </p>
      <label htmlFor="erase-confirmation" className="sr-only">
        Type {CONFIRMATION} to confirm
      </label>
      <Input
        id="erase-confirmation"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        autoComplete="off"
        autoFocus
      />
      <div className="flex gap-2">
        <Button type="submit" variant="danger" size="sm" loading={pending} disabled={typed !== CONFIRMATION}>
          Erase
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
          Keep
        </Button>
      </div>
      <FormError message={error} />
    </form>
  );
}
