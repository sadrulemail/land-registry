'use client';

import Link from 'next/link';
import { type FormEvent, useRef, useState } from 'react';
import { Alert, Button, Field, FormError, Input, Select, linkClass } from '@/components/ui';
import { api, errorMessage } from '@/lib/client-api';
import { LOCAL_NUMBER_PATTERN, parseLocalNumber, shortHash, toAsciiDigits } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { partyName, partyOption } from '@/lib/i18n/dictionaries';
import { CURRENCY_PATTERN, INSTRUMENT_NUMBER_PATTERN, YEAR_PATTERN } from '@/lib/patterns';
import { plotTitle } from '@/lib/plot';
import {
  INSTRUMENT_TYPES,
  type InstrumentType,
  type Parcel,
  type ParcelDetail,
  type Party,
  REGISTERED_INSTRUMENTS,
  type RegistryDocument,
  type Transfer,
} from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

export interface SelectedParcel {
  parcel: ParcelDetail;
  deeds: RegistryDocument[];
}

const text = (form: FormData, name: string): string => String(form.get(name) ?? '').trim();

export function InitiateTransferForm({
  parcels,
  parties,
  initial,
  today,
}: {
  parcels: Parcel[];
  parties: Party[];
  initial: SelectedParcel | null;
  today: string;
}) {
  const { t, f, locale } = useI18n();
  const [selected, setSelected] = useState<SelectedParcel | null>(initial);
  const [loading, setLoading] = useState(false);
  const [instrumentType, setInstrumentType] = useState<InstrumentType | ''>('');
  // For instruments that need not be registered, the reference is optional but goes all together.
  const [referenceStarted, setReferenceStarted] = useState(false);
  const [consideration, setConsideration] = useState('');
  const latestRequest = useRef(0);
  const { pending, error, setError, submit } = useSubmit();

  const registered = instrumentType !== '' && REGISTERED_INSTRUMENTS.includes(instrumentType);
  const referenceRequired = registered || referenceStarted;

  async function selectParcel(id: string) {
    const request = ++latestRequest.current;
    setSelected(null);
    setError(null);
    if (!id) return;
    setLoading(true);
    try {
      const [parcel, documents] = await Promise.all([
        api<ParcelDetail>(`/parcels/${id}`),
        api<RegistryDocument[]>(`/parcels/${id}/documents`),
      ]);
      // Ignore answers to an earlier choice that arrive after a later one.
      if (request !== latestRequest.current) return;
      setSelected({ parcel, deeds: documents.filter((document) => document.docType === 'DEED') });
    } catch (caught) {
      if (request === latestRequest.current) setError(errorMessage(caught, t));
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    const amountText = text(form, 'consideration');
    const amount = amountText ? parseLocalNumber(amountText) : null;
    if (amountText && amount === null) {
      setError(t.errors.invalidNumber);
      return;
    }
    const instrumentNumber = text(form, 'instrumentNumber');
    const instrumentYear = text(form, 'instrumentYear');
    const issuingOffice = text(form, 'issuingOffice');
    submit(async () => {
      const transfer = await api<Transfer>('/transfers', {
        json: {
          parcelId: selected.parcel.id,
          toPartyId: text(form, 'toPartyId'),
          deedDocumentId: text(form, 'deedDocumentId'),
          instrumentType,
          ...(instrumentNumber && {
            instrumentNumber,
            instrumentYear: Number(toAsciiDigits(instrumentYear)),
            issuingOffice,
          }),
          completionDate: text(form, 'completionDate'),
          ...(amount !== null && { consideration: amount, currency: text(form, 'currency').toUpperCase() }),
        },
      });
      return `/transfers/${transfer.id}`;
    });
  }

  const parcel = selected?.parcel;
  const recipients = parties.filter((party) => party.id !== parcel?.currentOwner.id);
  const encumbered = (parcel?.records.blockingEncumbrances ?? 0) > 0;
  const blocked =
    Boolean(parcel?.pendingTransferId) || encumbered || (selected !== null && selected.deeds.length === 0);

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label={t.transferForm.parcel} htmlFor="parcelId">
        <Select
          id="parcelId"
          name="parcelId"
          required
          value={parcel?.id ?? ''}
          onChange={(event) => void selectParcel(event.target.value)}
        >
          <option value="" disabled>
            {t.transferForm.chooseParcel}
          </option>
          {parcels.map((option) => (
            <option key={option.id} value={option.id}>
              {plotTitle(option, t, f)}, {t.plot.mouza(option.mouza, f.digits(option.jlNumber))} —{' '}
              {partyName(option.currentOwner, locale)}
            </option>
          ))}
        </Select>
      </Field>

      {loading && <p className="text-sm text-stone-500">{t.transferForm.loadingParcel}</p>}

      {parcel && (
        <div className="rounded-lg border border-stone-200 bg-stone-50 px-4 py-3 text-sm">
          <p className="text-stone-500">{t.transferForm.registeredOwner}</p>
          <p className="font-medium text-stone-900">
            {partyName(parcel.currentOwner, locale)}
            <span className="font-normal text-stone-500">
              {' · '}
              {t.transferForm.since(f.date(parcel.ownedSince))}
            </span>
          </p>
        </div>
      )}

      {parcel?.pendingTransferId && (
        <Alert tone="warning" title={t.transferForm.alreadyPendingTitle}>
          {t.transferForm.alreadyPendingText}{' '}
          <Link href={`/transfers/${parcel.pendingTransferId}`} className={linkClass}>
            {t.transferForm.openIt}
          </Link>
        </Alert>
      )}

      {parcel && encumbered && (
        <Alert tone="error" title={t.transferForm.blockedTitle}>
          {t.transferForm.blockedText}{' '}
          <Link href={`/parcels/${parcel.id}`} className={linkClass}>
            {t.transferForm.noDeedLink}
          </Link>
        </Alert>
      )}

      {selected && selected.deeds.length === 0 && (
        <Alert tone="warning" title={t.transferForm.noDeedTitle}>
          {t.transferForm.noDeedBefore}
          <Link href={`/parcels/${selected.parcel.id}`} className={linkClass}>
            {t.transferForm.noDeedLink}
          </Link>
          {t.transferForm.noDeedAfter}
        </Alert>
      )}

      {selected && !blocked && (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t.transferForm.to} htmlFor="toPartyId" hint={t.transferForm.toHint}>
              <Select
                id="toPartyId"
                name="toPartyId"
                required
                defaultValue=""
                aria-describedby="toPartyId-hint"
              >
                <option value="" disabled>
                  {t.transferForm.chooseParty}
                </option>
                {recipients.map((party) => (
                  <option key={party.id} value={party.id}>
                    {partyOption(party, t)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.transferForm.deed} htmlFor="deedDocumentId" hint={t.transferForm.deedHint}>
              <Select
                id="deedDocumentId"
                name="deedDocumentId"
                required
                defaultValue=""
                aria-describedby="deedDocumentId-hint"
              >
                <option value="" disabled>
                  {t.transferForm.chooseDeed}
                </option>
                {selected.deeds.map((deed) => (
                  <option key={deed.id} value={deed.id}>
                    {deed.fileName} · {f.date(deed.anchoredAt)} · {shortHash(deed.sha256, 4)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <fieldset
            className="space-y-4 rounded-lg border border-stone-200 p-4"
            onInput={(event) => {
              const target = event.target as HTMLInputElement;
              if (['instrumentNumber', 'instrumentYear', 'issuingOffice'].includes(target.name)) {
                const form = target.form;
                const values = ['instrumentNumber', 'instrumentYear', 'issuingOffice'].map((name) =>
                  String((form?.elements.namedItem(name) as HTMLInputElement | null)?.value ?? '').trim(),
                );
                setReferenceStarted(values.some(Boolean));
              }
            }}
          >
            <Field label={t.transferForm.instrumentType} htmlFor="instrumentType">
              <Select
                id="instrumentType"
                name="instrumentType"
                required
                value={instrumentType}
                onChange={(event) => setInstrumentType(event.target.value as InstrumentType)}
              >
                <option value="" disabled>
                  {t.common.choose}
                </option>
                {INSTRUMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t.enums.instrumentType[type]}
                  </option>
                ))}
              </Select>
            </Field>
            {instrumentType && (
              <p className="text-xs text-stone-600">
                {registered ? t.transferForm.registrationRequired : t.transferForm.registrationOptional}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,3fr)]">
              <Field
                label={t.transferForm.instrumentNumber}
                htmlFor="instrumentNumber"
                optional={!referenceRequired && t.common.optional}
              >
                <Input
                  id="instrumentNumber"
                  name="instrumentNumber"
                  required={referenceRequired}
                  pattern={INSTRUMENT_NUMBER_PATTERN}
                  maxLength={40}
                  autoComplete="off"
                  className="uppercase"
                />
              </Field>
              <Field
                label={t.transferForm.instrumentYear}
                htmlFor="instrumentYear"
                optional={!referenceRequired && t.common.optional}
              >
                <Input
                  id="instrumentYear"
                  name="instrumentYear"
                  required={referenceRequired}
                  inputMode="numeric"
                  pattern={YEAR_PATTERN}
                  maxLength={4}
                  autoComplete="off"
                />
              </Field>
              <Field
                label={t.transferForm.issuingOffice}
                htmlFor="issuingOffice"
                optional={!referenceRequired && t.common.optional}
              >
                <Input
                  id="issuingOffice"
                  name="issuingOffice"
                  required={referenceRequired}
                  minLength={3}
                  maxLength={120}
                  placeholder={t.transferForm.issuingOfficePlaceholder}
                />
              </Field>
            </div>
          </fieldset>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field
              label={t.transferForm.completionDate}
              htmlFor="completionDate"
              hint={t.transferForm.completionHint}
            >
              <Input
                id="completionDate"
                name="completionDate"
                type="date"
                required
                min={parcel?.ownedSince ?? undefined}
                max={today}
                aria-describedby="completionDate-hint"
              />
            </Field>
            <Field label={t.transferForm.consideration} htmlFor="consideration" optional={t.common.optional}>
              <Input
                id="consideration"
                name="consideration"
                inputMode="decimal"
                pattern={LOCAL_NUMBER_PATTERN}
                maxLength={24}
                value={consideration}
                onChange={(event) => setConsideration(event.target.value)}
              />
            </Field>
            <Field
              label={t.transferForm.currency}
              htmlFor="currency"
              optional={!consideration && t.common.optional}
              hint={t.transferForm.currencyHint}
            >
              <Input
                id="currency"
                name="currency"
                required={Boolean(consideration)}
                defaultValue="BDT"
                pattern={CURRENCY_PATTERN}
                maxLength={3}
                className="uppercase"
                aria-describedby="currency-hint"
              />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-stone-100 pt-5">
            <Button type="submit" loading={pending}>
              {t.transferForm.submit}
            </Button>
            <p className="text-xs text-stone-500">{t.transferForm.submitNote}</p>
          </div>
        </>
      )}
      <FormError message={error} />
    </form>
  );
}
