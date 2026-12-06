'use client';

// Forms for the land records kept beside a parcel: mutation (namjari), land development tax receipts
// (dakhila) and encumbrances. Each posts to the API and re-renders the page, which shows the new state.

import { type LucideIcon, Plus } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Button, Field, FormError, Input, Select, Textarea, cx } from '@/components/ui';
import { api } from '@/lib/client-api';
import { LOCAL_NUMBER_PATTERN, parseLocalNumber } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { LAND_RECORD_PATTERN, OFFICE_REFERENCE_PATTERN } from '@/lib/patterns';
import {
  BLOCKS_TRANSFER_BY_DEFAULT,
  type DocumentType,
  ENCUMBRANCE_KINDS,
  type EncumbranceKind,
} from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

/** A document recorded on this parcel, as a choice in a form. */
export interface DocumentChoice {
  id: string;
  fileName: string;
  docType: DocumentType;
}

const text = (form: FormData, name: string): string => String(form.get(name) ?? '').trim();
/** The field's text, or undefined when it was left empty, so optional fields are left out of the request. */
const optional = (form: FormData, name: string): string | undefined => text(form, name) || undefined;

/** A section's "record a new …" form, folded away until it is wanted. */
function AddPanel({
  label,
  icon: Icon = Plus,
  children,
}: {
  label: string;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <details className="group border-t border-stone-100">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium text-brand-700 hover:bg-stone-50 [&::-webkit-details-marker]:hidden">
        <Icon className="h-4 w-4" aria-hidden />
        {label}
      </summary>
      <div className="px-5 pt-1 pb-5">{children}</div>
    </details>
  );
}

/** An action on one record (approve, void, release) that opens a short form under it. */
function RowAction({
  label,
  tone = 'secondary',
  children,
}: {
  label: string;
  tone?: 'secondary' | 'danger';
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button
        size="sm"
        variant={tone === 'danger' ? 'ghost' : 'secondary'}
        className={tone === 'danger' ? 'text-red-700 hover:text-red-800' : undefined}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
    );
  }
  return (
    <div className="mt-1 w-full rounded-lg border border-stone-200 bg-stone-50 p-4">
      {children(() => setOpen(false))}
    </div>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return (
    <Button size="sm" variant="ghost" onClick={onClick}>
      {t.common.close}
    </Button>
  );
}

function DocumentSelect({
  id,
  name,
  documents,
  label,
  hint,
}: {
  id: string;
  name: string;
  documents: DocumentChoice[];
  label: string;
  hint: string;
}) {
  const { t } = useI18n();
  return (
    <Field label={label} htmlFor={id} optional={t.common.optional} hint={hint}>
      <Select id={id} name={name} defaultValue="" aria-describedby={`${id}-hint`}>
        <option value="">{t.landRecords.noDocument}</option>
        {documents.map((document) => (
          <option key={document.id} value={document.id}>
            {document.fileName} · {t.enums.documentType[document.docType]}
          </option>
        ))}
      </Select>
    </Field>
  );
}

/* ── Mutation (namjari) ─────────────────────────────────────────────────────────────────────────────── */

export function ApplyMutationForm({
  parcelId,
  ownerName,
  today,
}: {
  parcelId: string;
  ownerName: string;
  today: string;
}) {
  const { t } = useI18n();
  const { pending, error, submit } = useSubmit();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit(async () => {
      await api(`/parcels/${parcelId}/mutations`, {
        json: {
          caseNumber: text(form, 'caseNumber'),
          office: text(form, 'office'),
          appliedOn: text(form, 'appliedOn'),
        },
      });
    });
  }

  return (
    <AddPanel label={t.landRecords.applyTitle}>
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="text-sm text-stone-600">{t.landRecords.applyFor(ownerName)}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.landRecords.caseNumber} htmlFor="mutation-case">
            <Input
              id="mutation-case"
              name="caseNumber"
              required
              pattern={OFFICE_REFERENCE_PATTERN}
              maxLength={64}
              className="uppercase"
            />
          </Field>
          <Field label={t.landRecords.appliedOn} htmlFor="mutation-applied">
            <Input id="mutation-applied" name="appliedOn" type="date" required max={today} />
          </Field>
        </div>
        <Field label={t.landRecords.office} htmlFor="mutation-office">
          <Input
            id="mutation-office"
            name="office"
            required
            minLength={3}
            maxLength={120}
            placeholder={t.landRecords.officePlaceholder}
          />
        </Field>
        <Button type="submit" loading={pending}>
          {t.landRecords.apply}
        </Button>
        <FormError message={error} />
      </form>
    </AddPanel>
  );
}

type Decision = 'approve' | 'reject';

/** A registrar's decision on an open mutation case: approve with the new khatian, or reject. */
export function DecideMutation({ mutationId, today }: { mutationId: string; today: string }) {
  const { t } = useI18n();
  const { pending, error, submit } = useSubmit();
  const [last, setLast] = useState<Decision | null>(null);
  const prefix = `decide-${mutationId}`;

  function decide(event: FormEvent<HTMLFormElement>, decision: Decision) {
    event.preventDefault();
    setLast(decision);
    const form = new FormData(event.currentTarget);
    const common = { decidedOn: text(form, 'decidedOn'), note: optional(form, 'note') };
    submit(async () => {
      if (decision === 'approve') {
        await api(`/mutations/${mutationId}/approve`, {
          json: {
            ...common,
            newKhatianNumber: text(form, 'newKhatianNumber'),
            dcrNumber: optional(form, 'dcrNumber'),
          },
        });
      } else {
        await api(`/mutations/${mutationId}/reject`, { json: common });
      }
    });
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <RowAction label={t.landRecords.approve}>
        {(close) => (
          <form onSubmit={(event) => decide(event, 'approve')} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t.landRecords.newKhatian} htmlFor={`${prefix}-khatian`}>
                <Input
                  id={`${prefix}-khatian`}
                  name="newKhatianNumber"
                  required
                  pattern={LAND_RECORD_PATTERN}
                  maxLength={51}
                  className="uppercase"
                />
              </Field>
              <Field label={t.landRecords.decidedOn} htmlFor={`${prefix}-date`}>
                <Input id={`${prefix}-date`} name="decidedOn" type="date" required max={today} />
              </Field>
            </div>
            <Field
              label={t.landRecords.dcrNumber}
              htmlFor={`${prefix}-dcr`}
              optional={t.common.optional}
              hint={t.landRecords.dcrHint}
            >
              <Input
                id={`${prefix}-dcr`}
                name="dcrNumber"
                pattern={OFFICE_REFERENCE_PATTERN}
                maxLength={64}
                className="uppercase"
                aria-describedby={`${prefix}-dcr-hint`}
              />
            </Field>
            <Field
              label={t.landRecords.note}
              htmlFor={`${prefix}-note`}
              optional={t.common.optional}
              hint={t.landRecords.noteHint}
            >
              <Textarea
                id={`${prefix}-note`}
                name="note"
                maxLength={500}
                rows={2}
                aria-describedby={`${prefix}-note-hint`}
              />
            </Field>
            <p className="text-xs text-stone-500">{t.landRecords.approveNote}</p>
            <div className="flex gap-2">
              <Button type="submit" size="sm" loading={pending && last === 'approve'}>
                {t.landRecords.confirmApprove}
              </Button>
              <CloseButton onClick={close} />
            </div>
            <FormError message={last === 'approve' ? error : null} />
          </form>
        )}
      </RowAction>
      <RowAction label={t.landRecords.reject} tone="danger">
        {(close) => (
          <form onSubmit={(event) => decide(event, 'reject')} className="space-y-3">
            <Field label={t.landRecords.decidedOn} htmlFor={`${prefix}-reject-date`}>
              <Input id={`${prefix}-reject-date`} name="decidedOn" type="date" required max={today} />
            </Field>
            <Field label={t.landRecords.note} htmlFor={`${prefix}-reject-note`} optional={t.common.optional}>
              <Textarea id={`${prefix}-reject-note`} name="note" maxLength={500} rows={2} />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" size="sm" variant="danger" loading={pending && last === 'reject'}>
                {t.landRecords.confirmReject}
              </Button>
              <CloseButton onClick={close} />
            </div>
            <FormError message={last === 'reject' ? error : null} />
          </form>
        )}
      </RowAction>
    </div>
  );
}

/* ── Land development tax ───────────────────────────────────────────────────────────────────────────── */

/** Fiscal years offered: the current one and the fifteen before it, newest first. */
const FISCAL_YEARS_SHOWN = 16;

export function RecordLandTaxForm({
  parcelId,
  currentFiscalYear,
  documents,
  today,
}: {
  parcelId: string;
  currentFiscalYear: number;
  documents: DocumentChoice[];
  today: string;
}) {
  const { t, f } = useI18n();
  const { pending, error, setError, submit } = useSubmit();
  const [exempt, setExempt] = useState(false);
  const years = Array.from({ length: FISCAL_YEARS_SHOWN }, (_, index) => currentFiscalYear - index);
  const receipts = documents.filter((document) => document.docType === 'LAND_TAX_RECEIPT');

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = exempt ? 0 : parseLocalNumber(text(form, 'amount'));
    if (amount === null) {
      setError(t.errors.invalidNumber);
      return;
    }
    submit(async () => {
      await api(`/parcels/${parcelId}/land-tax`, {
        json: {
          fiscalYear: Number(text(form, 'fiscalYear')),
          amount,
          exempt,
          receiptNumber: exempt ? undefined : optional(form, 'receiptNumber'),
          paidOn: text(form, 'paidOn'),
          documentId: optional(form, 'documentId'),
        },
      });
    });
  }

  return (
    <AddPanel label={t.landRecords.recordPayment}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.landRecords.fiscalYear} htmlFor="tax-year">
            <Select id="tax-year" name="fiscalYear" required defaultValue={String(currentFiscalYear)}>
              {years.map((year) => (
                <option key={year} value={year}>
                  {f.fiscalYear(year)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t.landRecords.paidOn} htmlFor="tax-paid">
            <Input id="tax-paid" name="paidOn" type="date" required max={today} />
          </Field>
        </div>
        <label className="flex items-start gap-2 text-sm text-stone-700">
          <input
            type="checkbox"
            name="exempt"
            checked={exempt}
            onChange={(event) => setExempt(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-stone-300 accent-brand-700"
          />
          <span>
            {t.landRecords.exempt}
            <span className="block text-xs text-stone-500">{t.landRecords.exemptHint}</span>
          </span>
        </label>
        {!exempt && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.landRecords.amountTaka} htmlFor="tax-amount">
              <Input
                id="tax-amount"
                name="amount"
                required
                inputMode="decimal"
                pattern={LOCAL_NUMBER_PATTERN}
                maxLength={20}
              />
            </Field>
            <Field label={t.landRecords.receiptNumber} htmlFor="tax-receipt">
              <Input
                id="tax-receipt"
                name="receiptNumber"
                required
                pattern={OFFICE_REFERENCE_PATTERN}
                maxLength={64}
                className="uppercase"
              />
            </Field>
          </div>
        )}
        <DocumentSelect
          id="tax-document"
          name="documentId"
          documents={receipts}
          label={t.landRecords.receiptDocument}
          hint={t.landRecords.receiptDocumentHint}
        />
        <Button type="submit" loading={pending}>
          {t.landRecords.recordPaymentSubmit}
        </Button>
        <FormError message={error} />
      </form>
    </AddPanel>
  );
}

export function VoidLandTax({ paymentId }: { paymentId: string }) {
  const { t } = useI18n();
  const { pending, error, submit } = useSubmit();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = text(new FormData(event.currentTarget), 'reason');
    submit(async () => {
      await api(`/land-tax/${paymentId}/void`, { json: { reason } });
    });
  }

  return (
    <RowAction label={t.landRecords.void} tone="danger">
      {(close) => (
        <form onSubmit={onSubmit} className="space-y-3">
          <Field label={t.landRecords.voidReason} htmlFor={`void-${paymentId}`}>
            <Textarea
              id={`void-${paymentId}`}
              name="reason"
              required
              minLength={3}
              maxLength={500}
              rows={2}
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="danger" loading={pending}>
              {t.landRecords.confirmVoid}
            </Button>
            <CloseButton onClick={close} />
          </div>
          <FormError message={error} />
        </form>
      )}
    </RowAction>
  );
}

/* ── Encumbrances ───────────────────────────────────────────────────────────────────────────────────── */

export function RecordEncumbranceForm({
  parcelId,
  documents,
  today,
}: {
  parcelId: string;
  documents: DocumentChoice[];
  today: string;
}) {
  const { t } = useI18n();
  const { pending, error, submit } = useSubmit();
  const [kind, setKind] = useState<EncumbranceKind | ''>('');
  const [blocks, setBlocks] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit(async () => {
      await api(`/parcels/${parcelId}/encumbrances`, {
        json: {
          kind,
          blocksTransfer: blocks,
          reference: text(form, 'reference'),
          authority: text(form, 'authority'),
          details: optional(form, 'details'),
          effectiveFrom: text(form, 'effectiveFrom'),
          documentId: optional(form, 'documentId'),
        },
      });
    });
  }

  return (
    <AddPanel label={t.landRecords.recordEncumbrance}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.documents.type} htmlFor="encumbrance-kind">
            <Select
              id="encumbrance-kind"
              name="kind"
              required
              value={kind}
              onChange={(event) => {
                const next = event.target.value as EncumbranceKind;
                setKind(next);
                // Start from the kind's usual effect; the registrar can still change it.
                setBlocks(BLOCKS_TRANSFER_BY_DEFAULT[next]);
              }}
            >
              <option value="" disabled>
                {t.common.choose}
              </option>
              {ENCUMBRANCE_KINDS.map((option) => (
                <option key={option} value={option}>
                  {t.enums.encumbranceKind[option]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t.landRecords.effectiveFrom} htmlFor="encumbrance-from">
            <Input id="encumbrance-from" name="effectiveFrom" type="date" required max={today} />
          </Field>
        </div>
        <label className={cx('flex items-center gap-2 text-sm', blocks ? 'text-red-800' : 'text-stone-700')}>
          <input
            type="checkbox"
            name="blocksTransfer"
            checked={blocks}
            onChange={(event) => setBlocks(event.target.checked)}
            className="h-4 w-4 rounded border-stone-300 accent-red-700"
          />
          {t.landRecords.blocksTransferLabel}
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t.landRecords.reference}
            htmlFor="encumbrance-reference"
            hint={t.landRecords.referenceHint}
          >
            <Input
              id="encumbrance-reference"
              name="reference"
              required
              maxLength={100}
              aria-describedby="encumbrance-reference-hint"
            />
          </Field>
          <Field
            label={t.landRecords.authority}
            htmlFor="encumbrance-authority"
            hint={t.landRecords.authorityHint}
          >
            <Input
              id="encumbrance-authority"
              name="authority"
              required
              minLength={3}
              maxLength={200}
              aria-describedby="encumbrance-authority-hint"
            />
          </Field>
        </div>
        <Field label={t.landRecords.details} htmlFor="encumbrance-details" optional={t.common.optional}>
          <Textarea id="encumbrance-details" name="details" maxLength={1000} rows={2} />
        </Field>
        <DocumentSelect
          id="encumbrance-document"
          name="documentId"
          documents={documents}
          label={t.landRecords.supportingDocument}
          hint={t.landRecords.supportingDocumentHint}
        />
        <Button type="submit" loading={pending}>
          {t.landRecords.recordEncumbranceSubmit}
        </Button>
        <FormError message={error} />
      </form>
    </AddPanel>
  );
}

export function ReleaseEncumbrance({
  encumbranceId,
  documents,
  today,
}: {
  encumbranceId: string;
  documents: DocumentChoice[];
  today: string;
}) {
  const { t } = useI18n();
  const { pending, error, submit } = useSubmit();
  const prefix = `release-${encumbranceId}`;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit(async () => {
      await api(`/encumbrances/${encumbranceId}/release`, {
        json: {
          releasedOn: text(form, 'releasedOn'),
          releaseReference: optional(form, 'releaseReference'),
          releaseDocumentId: optional(form, 'releaseDocumentId'),
        },
      });
    });
  }

  return (
    <RowAction label={t.landRecords.release}>
      {(close) => (
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.landRecords.releasedOn} htmlFor={`${prefix}-date`}>
              <Input id={`${prefix}-date`} name="releasedOn" type="date" required max={today} />
            </Field>
            <Field
              label={t.landRecords.releaseReference}
              htmlFor={`${prefix}-reference`}
              optional={t.common.optional}
            >
              <Input id={`${prefix}-reference`} name="releaseReference" maxLength={100} />
            </Field>
          </div>
          <DocumentSelect
            id={`${prefix}-document`}
            name="releaseDocumentId"
            documents={documents}
            label={t.landRecords.supportingDocument}
            hint={t.landRecords.supportingDocumentHint}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={pending}>
              {t.landRecords.confirmRelease}
            </Button>
            <CloseButton onClick={close} />
          </div>
          <FormError message={error} />
        </form>
      )}
    </RowAction>
  );
}
