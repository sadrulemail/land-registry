'use client';

import { Eraser } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Button, FormError, Input } from '@/components/ui';
import { api } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n/client';
import { useSubmit } from '@/lib/use-submit';

/** Typed in Latin letters in either language, so it reads the same on every keyboard. */
const CONFIRMATION = 'ERASE';

/** Erases a party's personal data after the administrator types a confirmation word. Cannot be undone. */
export function EraseParty({ partyId }: { partyId: string }) {
  const { t } = useI18n();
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
        <Eraser className="h-4 w-4" aria-hidden /> {t.party.erase}
      </Button>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="w-full max-w-sm space-y-2 rounded-lg border border-red-200 bg-red-50 p-4"
    >
      <p className="text-sm text-red-900">{t.party.eraseWarning}</p>
      <label htmlFor="erase-confirmation" className="block text-sm font-medium text-red-900">
        {t.party.eraseType(CONFIRMATION)}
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
          {t.party.eraseButton}
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
          {t.party.keep}
        </Button>
      </div>
      <FormError message={error} />
    </form>
  );
}
