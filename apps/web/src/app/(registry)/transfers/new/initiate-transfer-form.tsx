'use client';

import Link from 'next/link';
import { type FormEvent, useRef, useState } from 'react';
import { Alert, Button, Field, FormError, Input, Select, linkClass } from '@/components/ui';
import { api, errorMessage } from '@/lib/client-api';
import { formatDate, humanize, shortHash } from '@/lib/format';
import type { Parcel, ParcelDetail, Party, RegistryDocument, Transfer } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

export interface SelectedParcel {
  parcel: ParcelDetail;
  deeds: RegistryDocument[];
}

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
  const [selected, setSelected] = useState<SelectedParcel | null>(initial);
  const [loading, setLoading] = useState(false);
  const [consideration, setConsideration] = useState('');
  const latestRequest = useRef(0);
  const { pending, error, setError, submit } = useSubmit();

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
      if (request === latestRequest.current) setError(errorMessage(caught));
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    const amount = String(form.get('consideration') ?? '').trim();
    const currency = String(form.get('currency') ?? '')
      .trim()
      .toUpperCase();
    submit(async () => {
      const transfer = await api<Transfer>('/transfers', {
        json: {
          parcelId: selected.parcel.id,
          toPartyId: form.get('toPartyId'),
          deedDocumentId: form.get('deedDocumentId'),
          completionDate: form.get('completionDate'),
          ...(amount ? { consideration: Number(amount), currency } : {}),
        },
      });
      return `/transfers/${transfer.id}`;
    });
  }

  const parcel = selected?.parcel;
  const recipients = parties.filter((party) => party.id !== parcel?.currentOwner.id);
  const blocked = Boolean(parcel?.pendingTransferId) || (selected !== null && selected.deeds.length === 0);

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label="Parcel" htmlFor="parcelId">
        <Select
          id="parcelId"
          name="parcelId"
          required
          value={parcel?.id ?? ''}
          onChange={(event) => void selectParcel(event.target.value)}
        >
          <option value="" disabled>
            Choose a parcel…
          </option>
          {parcels.map((option) => (
            <option key={option.id} value={option.id}>
              {option.jurisdiction} · {option.titleNumber} — {option.address}
            </option>
          ))}
        </Select>
      </Field>

      {loading && <p className="text-sm text-stone-500">Loading the parcel…</p>}

      {parcel && (
        <div className="rounded-lg border border-stone-200 bg-stone-50 px-4 py-3 text-sm">
          <p className="text-stone-500">Registered owner</p>
          <p className="font-medium text-stone-900">
            {parcel.currentOwner.displayName}
            <span className="font-normal text-stone-500"> · since {formatDate(parcel.ownedSince)}</span>
          </p>
        </div>
      )}

      {parcel?.pendingTransferId && (
        <Alert tone="warning" title="This parcel already has a pending transfer">
          It must be completed or cancelled first.{' '}
          <Link href={`/transfers/${parcel.pendingTransferId}`} className={linkClass}>
            Open it
          </Link>
          .
        </Alert>
      )}

      {selected && selected.deeds.length === 0 && (
        <Alert tone="warning" title="No deed on this parcel yet">
          Record the executed deed on the{' '}
          <Link href={`/parcels/${selected.parcel.id}`} className={linkClass}>
            parcel page
          </Link>{' '}
          first, as a document of type Deed.
        </Alert>
      )}

      {selected && !blocked && (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Transfer to" htmlFor="toPartyId" hint="The new owner, as named in the deed.">
              <Select
                id="toPartyId"
                name="toPartyId"
                required
                defaultValue=""
                aria-describedby="toPartyId-hint"
              >
                <option value="" disabled>
                  Choose a party…
                </option>
                {recipients.map((party) => (
                  <option key={party.id} value={party.id}>
                    {party.displayName} · {humanize(party.kind)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Deed"
              htmlFor="deedDocumentId"
              hint="The executed deed this transfer gives effect to."
            >
              <Select
                id="deedDocumentId"
                name="deedDocumentId"
                required
                defaultValue=""
                aria-describedby="deedDocumentId-hint"
              >
                <option value="" disabled>
                  Choose the deed…
                </option>
                {selected.deeds.map((deed) => (
                  <option key={deed.id} value={deed.id}>
                    {deed.fileName} · {formatDate(deed.anchoredAt)} · {shortHash(deed.sha256, 4)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Completion date" htmlFor="completionDate" hint="As stated in the deed.">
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
            <Field label="Consideration" htmlFor="consideration" optional>
              <Input
                id="consideration"
                name="consideration"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={consideration}
                onChange={(event) => setConsideration(event.target.value)}
              />
            </Field>
            <Field label="Currency" htmlFor="currency" optional={!consideration} hint="ISO code, e.g. USD.">
              <Input
                id="currency"
                name="currency"
                required={Boolean(consideration)}
                pattern="[A-Za-z]{3}"
                maxLength={3}
                className="uppercase"
                aria-describedby="currency-hint"
              />
            </Field>
          </div>
          <div className="flex items-center gap-3 border-t border-stone-100 pt-5">
            <Button type="submit" loading={pending}>
              Initiate and sign
            </Button>
            <p className="text-xs text-stone-500">Writes to the ledger with your conveyancer key.</p>
          </div>
        </>
      )}
      <FormError message={error} />
    </form>
  );
}
