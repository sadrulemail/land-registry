'use client';

import { Pencil, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Button, Field, FormError, Input, Select } from '@/components/ui';
import { api } from '@/lib/client-api';
import { humanize } from '@/lib/format';
import { LAND_USES, type Parcel } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

/** Lets a registrar correct a parcel's description. Ownership never changes here: only a transfer changes it. */
export function EditParcel({ parcel }: { parcel: Parcel }) {
  const [open, setOpen] = useState(false);
  const { pending, error, submit } = useSubmit();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const changes: Record<string, unknown> = {};
    const address = String(form.get('address')).trim();
    const areaSqM = Number(form.get('areaSqM'));
    const landUse = String(form.get('landUse'));
    if (address !== parcel.address) changes.address = address;
    if (areaSqM !== parcel.areaSqM) changes.areaSqM = areaSqM;
    if (landUse !== parcel.landUse) changes.landUse = landUse;
    if (Object.keys(changes).length === 0) {
      setOpen(false);
      return;
    }
    submit(async () => {
      // `version` makes the API refuse the change if someone else corrected the parcel meanwhile.
      await api(`/parcels/${parcel.id}`, { method: 'PATCH', json: { ...changes, version: parcel.version } });
      setOpen(false);
    });
  }

  if (!open) {
    return (
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        <Pencil className="h-3.5 w-3.5" aria-hidden /> Correct
      </Button>
    );
  }

  return (
    <div className="w-full">
      <form onSubmit={onSubmit} className="space-y-3 rounded-lg border border-stone-200 bg-stone-50 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-stone-900">Correct parcel details</p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded p-1 text-stone-500 hover:bg-stone-200"
            aria-label="Close"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <Field label="Address" htmlFor="edit-address">
          <Input
            id="edit-address"
            name="address"
            required
            minLength={5}
            maxLength={300}
            defaultValue={parcel.address}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Area (m²)" htmlFor="edit-area">
            <Input
              id="edit-area"
              name="areaSqM"
              type="number"
              required
              min="0.01"
              step="0.01"
              defaultValue={parcel.areaSqM}
            />
          </Field>
          <Field label="Land use" htmlFor="edit-land-use">
            <Select id="edit-land-use" name="landUse" defaultValue={parcel.landUse}>
              {LAND_USES.map((use) => (
                <option key={use} value={use}>
                  {humanize(use)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <p className="text-xs text-stone-500">
          The new details hash is written to the ledger and the change is audited.
        </p>
        <Button type="submit" size="sm" loading={pending}>
          Save and sign
        </Button>
        <FormError message={error} />
      </form>
    </div>
  );
}
