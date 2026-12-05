'use client';

import type { FormEvent } from 'react';
import { Button, Field, FormError, Input, Select } from '@/components/ui';
import { api } from '@/lib/client-api';
import { humanize } from '@/lib/format';
import { PARTY_KINDS, type Party } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

export function CreatePartyForm() {
  const { pending, error, submit } = useSubmit();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const contactEmail = String(form.get('contactEmail') ?? '').trim();
    submit(async () => {
      const party = await api<Party>('/parties', {
        json: {
          kind: form.get('kind'),
          displayName: String(form.get('displayName')).trim(),
          ...(contactEmail ? { contactEmail } : {}),
        },
      });
      return `/parties/${party.id}`;
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Kind" htmlFor="new-kind">
        <Select id="new-kind" name="kind" required defaultValue="">
          <option value="" disabled>
            Choose…
          </option>
          {PARTY_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {humanize(kind)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Full legal name" htmlFor="new-name">
        <Input id="new-name" name="displayName" required minLength={2} maxLength={200} autoComplete="off" />
      </Field>
      <Field
        label="Contact email"
        htmlFor="new-email"
        optional
        hint="Visible to registry staff and conveyancers only."
      >
        <Input
          id="new-email"
          name="contactEmail"
          type="email"
          maxLength={254}
          autoComplete="off"
          aria-describedby="new-email-hint"
        />
      </Field>
      <Button type="submit" loading={pending} className="w-full">
        Record party
      </Button>
      <FormError message={error} />
    </form>
  );
}
