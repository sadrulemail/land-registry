'use client';

import Link from 'next/link';
import type { FormEvent } from 'react';
import { Button, Field, FormError, Input, Select, linkClass } from '@/components/ui';
import { api } from '@/lib/client-api';
import { humanize } from '@/lib/format';
import { LAND_USES, type Parcel, type Party } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

export function RegisterParcelForm({ parties, today }: { parties: Party[]; today: string }) {
  const { pending, error, submit } = useSubmit();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit(async () => {
      const parcel = await api<Parcel>('/parcels', {
        json: {
          jurisdiction: String(form.get('jurisdiction')).trim().toUpperCase(),
          titleNumber: String(form.get('titleNumber')).trim().toUpperCase(),
          address: String(form.get('address')).trim(),
          areaSqM: Number(form.get('areaSqM')),
          landUse: form.get('landUse'),
          ownerPartyId: form.get('ownerPartyId'),
          ownedSince: form.get('ownedSince'),
        },
      });
      return `/parcels/${parcel.id}`;
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Jurisdiction"
          htmlFor="jurisdiction"
          hint="Country code, hyphen, district — e.g. DM-NORTH."
        >
          <Input
            id="jurisdiction"
            name="jurisdiction"
            required
            pattern="[A-Za-z]{2}-[A-Za-z0-9]{1,13}"
            maxLength={16}
            className="uppercase"
            aria-describedby="jurisdiction-hint"
          />
        </Field>
        <Field label="Title number" htmlFor="titleNumber" hint="As printed on the official register.">
          <Input
            id="titleNumber"
            name="titleNumber"
            required
            pattern="[A-Za-z0-9][A-Za-z0-9/.\-]{0,63}"
            maxLength={64}
            className="uppercase"
            aria-describedby="titleNumber-hint"
          />
        </Field>
      </div>
      <Field label="Address" htmlFor="address">
        <Input id="address" name="address" required minLength={5} maxLength={300} autoComplete="off" />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Area (m²)" htmlFor="areaSqM">
          <Input
            id="areaSqM"
            name="areaSqM"
            type="number"
            required
            min="0.01"
            step="0.01"
            inputMode="decimal"
          />
        </Field>
        <Field label="Land use" htmlFor="landUse">
          <Select id="landUse" name="landUse" required defaultValue="">
            <option value="" disabled>
              Choose…
            </option>
            {LAND_USES.map((use) => (
              <option key={use} value={use}>
                {humanize(use)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Registered owner"
          htmlFor="ownerPartyId"
          hint={
            <>
              Not listed?{' '}
              <Link href="/parties" className={linkClass}>
                Record the party first
              </Link>
              .
            </>
          }
        >
          <Select
            id="ownerPartyId"
            name="ownerPartyId"
            required
            defaultValue=""
            aria-describedby="ownerPartyId-hint"
          >
            <option value="" disabled>
              Choose a party…
            </option>
            {parties.map((party) => (
              <option key={party.id} value={party.id}>
                {party.displayName} · {humanize(party.kind)}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Owned since"
          htmlFor="ownedSince"
          hint="Date the owner's title began, from the register."
        >
          <Input
            id="ownedSince"
            name="ownedSince"
            type="date"
            required
            max={today}
            aria-describedby="ownedSince-hint"
          />
        </Field>
      </div>
      <div className="flex items-center gap-3 border-t border-stone-100 pt-5">
        <Button type="submit" loading={pending}>
          Register and sign
        </Button>
        <p className="text-xs text-stone-500">Writes to the ledger with your registrar key.</p>
      </div>
      <FormError message={error} />
    </form>
  );
}
