'use client';

import { SURVEY_TYPES } from '@landreg/contracts';
import Link from 'next/link';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Button, Field, FormError, Input, Select, Textarea, linkClass } from '@/components/ui';
import { AREA_UNITS, type AreaUnit, toDecimals } from '@/lib/area';
import { api } from '@/lib/client-api';
import { LOCAL_INTEGER_PATTERN, LOCAL_NUMBER_PATTERN, parseLocalNumber, toAsciiDigits } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { partyOption } from '@/lib/i18n/dictionaries';
import { LAND_RECORD_PATTERN, UPAZILA_PATTERN } from '@/lib/patterns';
import { districtsByDivision } from '@/lib/plot';
import { LAND_USES, type Parcel, type Party } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

const text = (form: FormData, name: string): string => String(form.get(name) ?? '').trim();

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-5">
      <legend className="mb-4 text-sm font-semibold text-stone-900">{title}</legend>
      {children}
    </fieldset>
  );
}

export function RegisterParcelForm({ parties, today }: { parties: Party[]; today: string }) {
  const { t, f, locale } = useI18n();
  const { pending, error, setError, submit } = useSubmit();
  const [area, setArea] = useState('');
  const [unit, setUnit] = useState<AreaUnit>('DECIMAL');
  const areaNumber = parseLocalNumber(area);
  const areaDecimals = areaNumber === null ? null : toDecimals(areaNumber, unit);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (areaDecimals === null || areaDecimals <= 0) {
      setError(t.errors.invalidNumber);
      return;
    }
    const form = new FormData(event.currentTarget);
    const landClass = text(form, 'landClass');
    submit(async () => {
      const parcel = await api<Parcel>('/parcels', {
        json: {
          districtCode: text(form, 'districtCode'),
          upazila: text(form, 'upazila'),
          mouza: text(form, 'mouza'),
          jlNumber: Number(toAsciiDigits(text(form, 'jlNumber'))),
          surveyType: text(form, 'surveyType'),
          dagNumber: text(form, 'dagNumber'),
          khatianNumber: text(form, 'khatianNumber'),
          address: text(form, 'address'),
          areaDecimals,
          landUse: text(form, 'landUse'),
          ...(landClass && { landClass }),
          ownerPartyId: text(form, 'ownerPartyId'),
          ownedSince: text(form, 'ownedSince'),
        },
      });
      return `/parcels/${parcel.id}`;
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      <Section title={t.parcelForm.sectionLocation}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.plot.district} htmlFor="districtCode" hint={t.parcelForm.districtHint}>
            <Select
              id="districtCode"
              name="districtCode"
              required
              defaultValue=""
              aria-describedby="districtCode-hint"
            >
              <option value="" disabled>
                {t.parcelForm.chooseDistrict}
              </option>
              {districtsByDivision(locale).map((group) => (
                <optgroup key={group.division.code} label={group.label}>
                  {group.districts.map(({ district, label }) => (
                    <option key={district.code} value={district.code}>
                      {label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label={t.plot.upazila} htmlFor="upazila" hint={t.parcelForm.upazilaHint}>
            <Input
              id="upazila"
              name="upazila"
              required
              lang="en"
              pattern={UPAZILA_PATTERN}
              maxLength={48}
              autoComplete="off"
              aria-describedby="upazila-hint"
            />
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Field label={t.plot.mouzaLabel} htmlFor="mouza" hint={t.parcelForm.mouzaHint}>
            <Input
              id="mouza"
              name="mouza"
              required
              minLength={2}
              maxLength={80}
              autoComplete="off"
              aria-describedby="mouza-hint"
            />
          </Field>
          <Field label={t.plot.jlNumber} htmlFor="jlNumber" hint={t.parcelForm.jlHint}>
            <Input
              id="jlNumber"
              name="jlNumber"
              required
              inputMode="numeric"
              pattern={LOCAL_INTEGER_PATTERN}
              maxLength={4}
              autoComplete="off"
              aria-describedby="jlNumber-hint"
            />
          </Field>
        </div>
      </Section>

      <Section title={t.parcelForm.sectionRecord}>
        <Field label={t.plot.survey} htmlFor="surveyType" hint={t.parcelForm.surveyHint}>
          <Select
            id="surveyType"
            name="surveyType"
            required
            defaultValue=""
            aria-describedby="surveyType-hint"
          >
            <option value="" disabled>
              {t.common.choose}
            </option>
            {SURVEY_TYPES.map((type) => (
              <option key={type} value={type}>
                {t.enums.survey[type]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.plot.dagNumber} htmlFor="dagNumber" hint={t.parcelForm.dagHint}>
            <Input
              id="dagNumber"
              name="dagNumber"
              required
              pattern={LAND_RECORD_PATTERN}
              maxLength={51}
              autoComplete="off"
              className="uppercase"
              aria-describedby="dagNumber-hint"
            />
          </Field>
          <Field label={t.plot.khatianNumber} htmlFor="khatianNumber" hint={t.parcelForm.khatianHint}>
            <Input
              id="khatianNumber"
              name="khatianNumber"
              required
              pattern={LAND_RECORD_PATTERN}
              maxLength={51}
              autoComplete="off"
              className="uppercase"
              aria-describedby="khatianNumber-hint"
            />
          </Field>
        </div>
      </Section>

      <Section title={t.parcelForm.sectionLand}>
        <Field label={t.plot.address} htmlFor="address" hint={t.parcelForm.addressHint}>
          <Textarea
            id="address"
            name="address"
            required
            minLength={5}
            maxLength={300}
            rows={2}
            aria-describedby="address-hint"
          />
        </Field>
        <div className="grid gap-5 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Field label={t.parcelForm.areaValue} htmlFor="areaValue" hint={t.parcelForm.areaUnitNote}>
            <Input
              id="areaValue"
              name="areaValue"
              required
              inputMode="decimal"
              pattern={LOCAL_NUMBER_PATTERN}
              maxLength={20}
              autoComplete="off"
              value={area}
              onChange={(event) => setArea(event.target.value)}
              aria-describedby="areaValue-hint areaValue-converted"
            />
          </Field>
          <Field label={t.parcelForm.areaUnit} htmlFor="areaUnit">
            <Select
              id="areaUnit"
              name="areaUnit"
              value={unit}
              onChange={(event) => setUnit(event.target.value as AreaUnit)}
            >
              {AREA_UNITS.map((option) => (
                <option key={option} value={option}>
                  {t.enums.areaUnit[option]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <p id="areaValue-converted" aria-live="polite" className="-mt-2 text-sm text-stone-700">
          {areaDecimals !== null && areaDecimals > 0 && t.parcelForm.areaConverted(f.area(areaDecimals))}
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.plot.landUse} htmlFor="landUse">
            <Select id="landUse" name="landUse" required defaultValue="">
              <option value="" disabled>
                {t.common.choose}
              </option>
              {LAND_USES.map((use) => (
                <option key={use} value={use}>
                  {t.enums.landUse[use]}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={t.plot.landClass}
            htmlFor="landClass"
            optional={t.common.optional}
            hint={t.parcelForm.landClassHint}
          >
            <Input
              id="landClass"
              name="landClass"
              maxLength={40}
              autoComplete="off"
              aria-describedby="landClass-hint"
            />
          </Field>
        </div>
      </Section>

      <Section title={t.parcelForm.sectionOwner}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label={t.plot.owner}
            htmlFor="ownerPartyId"
            hint={
              <>
                {t.parcelForm.notListed}{' '}
                <Link href="/parties" className={linkClass}>
                  {t.parcelForm.recordPartyFirst}
                </Link>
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
                {t.parcelForm.chooseParty}
              </option>
              {parties.map((party) => (
                <option key={party.id} value={party.id}>
                  {partyOption(party, t)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t.plot.ownedSince} htmlFor="ownedSince" hint={t.parcelForm.ownedSinceHint}>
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
      </Section>

      <div className="flex flex-wrap items-center gap-3 border-t border-stone-100 pt-5">
        <Button type="submit" loading={pending}>
          {t.parcelForm.submit}
        </Button>
        <p className="text-xs text-stone-500">{t.parcelForm.submitNote}</p>
      </div>
      <FormError message={error} />
    </form>
  );
}
