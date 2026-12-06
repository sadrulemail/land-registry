'use client';

import { type FormEvent, useState } from 'react';
import { Button, Field, FormError, Input, Select, Textarea } from '@/components/ui';
import { api } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n/client';
import { ID_NUMBER_PATTERNS, MOBILE_PATTERN, TIN_PATTERN } from '@/lib/patterns';
import {
  GUARDIAN_RELATIONS,
  type GuardianRelation,
  PARTY_KINDS,
  PERSONAL_ID_TYPES,
  type Party,
  type PartyIdType,
  type PartyKind,
} from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

/** Identity documents by kind of party, as the API accepts them: people carry an NID, companies an RJSC number. */
function idTypesFor(kind: PartyKind | ''): readonly PartyIdType[] {
  if (kind === 'PERSON') return [...PERSONAL_ID_TYPES, 'OTHER'];
  return ['COMPANY_REGISTRATION', 'OTHER'];
}

const text = (form: FormData, name: string): string => String(form.get(name) ?? '').trim();
const optional = (form: FormData, name: string): string | undefined => text(form, name) || undefined;

export function CreatePartyForm() {
  const { t } = useI18n();
  const { pending, error, submit } = useSubmit();
  const [kind, setKind] = useState<PartyKind | ''>('');
  const [idType, setIdType] = useState<PartyIdType | ''>('');
  const person = kind === 'PERSON';
  const idTypes = idTypesFor(kind);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const guardianName = person ? optional(form, 'guardianName') : undefined;
    const idNumber = idType ? text(form, 'idNumber') : undefined;
    submit(async () => {
      const party = await api<Party>('/parties', {
        json: {
          kind,
          displayName: text(form, 'displayName'),
          nameBn: optional(form, 'nameBn'),
          // The relation goes only with a name: the API takes both or neither.
          ...(guardianName && {
            guardianName,
            guardianRelation: text(form, 'guardianRelation') as GuardianRelation,
          }),
          ...(idType && { idType, idNumber }),
          tin: optional(form, 'tin'),
          phone: optional(form, 'phone'),
          postalAddress: optional(form, 'postalAddress'),
          contactEmail: optional(form, 'contactEmail'),
        },
      });
      return `/parties/${party.id}`;
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label={t.partyForm.kind} htmlFor="new-kind">
        <Select
          id="new-kind"
          name="kind"
          required
          value={kind}
          onChange={(event) => {
            const next = event.target.value as PartyKind;
            setKind(next);
            if (idType && !idTypesFor(next).includes(idType)) setIdType('');
          }}
        >
          <option value="" disabled>
            {t.common.choose}
          </option>
          {PARTY_KINDS.map((option) => (
            <option key={option} value={option}>
              {t.enums.partyKind[option]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t.partyForm.displayName} htmlFor="new-name" hint={t.partyForm.displayNameHint}>
        <Input
          id="new-name"
          name="displayName"
          required
          lang="en"
          minLength={2}
          maxLength={200}
          autoComplete="off"
          aria-describedby="new-name-hint"
        />
      </Field>
      <Field label={t.partyForm.nameBn} htmlFor="new-name-bn" optional={t.common.optional}>
        <Input id="new-name-bn" name="nameBn" lang="bn" minLength={2} maxLength={200} autoComplete="off" />
      </Field>
      {person && (
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
          <Field label={t.partyForm.guardianRelation} htmlFor="new-guardian-relation">
            <Select id="new-guardian-relation" name="guardianRelation" defaultValue="FATHER">
              {GUARDIAN_RELATIONS.map((relation) => (
                <option key={relation} value={relation}>
                  {t.enums.guardianRelation[relation]}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={t.partyForm.guardianName}
            htmlFor="new-guardian-name"
            optional={t.common.optional}
            hint={t.partyForm.guardianHint}
          >
            <Input
              id="new-guardian-name"
              name="guardianName"
              minLength={2}
              maxLength={200}
              autoComplete="off"
              aria-describedby="new-guardian-name-hint"
            />
          </Field>
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
        <Field label={t.partyForm.idType} htmlFor="new-id-type" optional={t.common.optional}>
          <Select
            id="new-id-type"
            name="idType"
            value={idType}
            disabled={!kind}
            onChange={(event) => setIdType(event.target.value as PartyIdType | '')}
          >
            <option value="">{t.common.none}</option>
            {idTypes.map((option) => (
              <option key={option} value={option}>
                {t.enums.idType[option]}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={t.partyForm.idNumber}
          htmlFor="new-id-number"
          hint={idType === 'COMPANY_REGISTRATION' ? t.partyForm.companyIdHint : t.partyForm.idHint}
        >
          <Input
            id="new-id-number"
            name="idNumber"
            required={Boolean(idType)}
            disabled={!idType}
            pattern={idType ? ID_NUMBER_PATTERNS[idType] : undefined}
            maxLength={40}
            autoComplete="off"
            className="uppercase"
            aria-describedby="new-id-number-hint"
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={t.partyForm.tin}
          htmlFor="new-tin"
          optional={t.common.optional}
          hint={t.partyForm.tinHint}
        >
          <Input
            id="new-tin"
            name="tin"
            inputMode="numeric"
            pattern={TIN_PATTERN}
            maxLength={12}
            autoComplete="off"
            aria-describedby="new-tin-hint"
          />
        </Field>
        <Field
          label={t.partyForm.phone}
          htmlFor="new-phone"
          optional={t.common.optional}
          hint={t.partyForm.phoneHint}
        >
          <Input
            id="new-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            pattern={MOBILE_PATTERN}
            maxLength={20}
            autoComplete="off"
            aria-describedby="new-phone-hint"
          />
        </Field>
      </div>
      <Field label={t.partyForm.postalAddress} htmlFor="new-address" optional={t.common.optional}>
        <Textarea id="new-address" name="postalAddress" minLength={5} maxLength={300} rows={2} />
      </Field>
      <Field
        label={t.partyForm.contactEmail}
        htmlFor="new-email"
        optional={t.common.optional}
        hint={t.partyForm.privacyHint}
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
        {t.partyForm.submit}
      </Button>
      <FormError message={error} />
    </form>
  );
}
