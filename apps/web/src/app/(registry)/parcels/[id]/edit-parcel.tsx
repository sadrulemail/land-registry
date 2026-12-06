'use client';

import { Pencil, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Button, Field, FormError, Input, Select } from '@/components/ui';
import { api } from '@/lib/client-api';
import { LOCAL_NUMBER_PATTERN, parseLocalNumber, toAsciiDigits } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { LAND_RECORD_PATTERN } from '@/lib/patterns';
import { LAND_USES, type Parcel } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

const text = (form: FormData, name: string): string => String(form.get(name) ?? '').trim();

/**
 * Lets a registrar correct a parcel's description. What identifies the plot (district, upazila, JL, survey,
 * dag) never changes, and neither does ownership: only a transfer changes it.
 */
export function EditParcel({ parcel }: { parcel: Parcel }) {
  const { t, f } = useI18n();
  const [open, setOpen] = useState(false);
  const { pending, error, setError, submit } = useSubmit();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const areaDecimals = parseLocalNumber(text(form, 'areaDecimals'));
    if (areaDecimals === null || areaDecimals <= 0) {
      setError(t.errors.invalidNumber);
      return;
    }
    const next = {
      mouza: text(form, 'mouza').replace(/\s+/g, ' '),
      khatianNumber: toAsciiDigits(text(form, 'khatianNumber')).replace(/\s+/g, '').toUpperCase(),
      address: text(form, 'address'),
      areaDecimals,
      landUse: text(form, 'landUse'),
      landClass: text(form, 'landClass'),
    };
    const current = { ...parcel, landClass: parcel.landClass ?? '' };
    const changes = Object.fromEntries(
      Object.entries(next).filter(([key, value]) => value !== current[key as keyof typeof next]),
    );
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
        <Pencil className="h-3.5 w-3.5" aria-hidden /> {t.parcelForm.correct}
      </Button>
    );
  }

  return (
    <div className="w-full">
      <form onSubmit={onSubmit} className="space-y-3 rounded-lg border border-stone-200 bg-stone-50 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-stone-900">{t.parcelForm.correctTitle}</p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded p-1 text-stone-500 hover:bg-stone-200"
            aria-label={t.common.close}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t.plot.mouzaLabel} htmlFor="edit-mouza">
            <Input
              id="edit-mouza"
              name="mouza"
              required
              minLength={2}
              maxLength={80}
              defaultValue={parcel.mouza}
            />
          </Field>
          <Field label={t.plot.khatianNumber} htmlFor="edit-khatian">
            <Input
              id="edit-khatian"
              name="khatianNumber"
              required
              pattern={LAND_RECORD_PATTERN}
              maxLength={51}
              className="uppercase"
              defaultValue={f.digits(parcel.khatianNumber)}
            />
          </Field>
        </div>
        <Field label={t.plot.address} htmlFor="edit-address">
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
          <Field label={`${t.plot.area} (${t.enums.areaUnit.DECIMAL})`} htmlFor="edit-area">
            <Input
              id="edit-area"
              name="areaDecimals"
              required
              inputMode="decimal"
              pattern={LOCAL_NUMBER_PATTERN}
              maxLength={20}
              defaultValue={f.digits(parcel.areaDecimals)}
            />
          </Field>
          <Field label={t.plot.landUse} htmlFor="edit-land-use">
            <Select id="edit-land-use" name="landUse" defaultValue={parcel.landUse}>
              {LAND_USES.map((use) => (
                <option key={use} value={use}>
                  {t.enums.landUse[use]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field
          label={t.plot.landClass}
          htmlFor="edit-land-class"
          optional={t.common.optional}
          hint={t.parcelForm.landClassClear}
        >
          <Input
            id="edit-land-class"
            name="landClass"
            maxLength={40}
            defaultValue={parcel.landClass ?? ''}
            aria-describedby="edit-land-class-hint"
          />
        </Field>
        <p className="text-xs text-stone-500">{t.parcelForm.correctNote}</p>
        <Button type="submit" size="sm" loading={pending}>
          {t.parcelForm.save}
        </Button>
        <FormError message={error} />
      </form>
    </div>
  );
}
