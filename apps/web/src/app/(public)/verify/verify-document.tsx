'use client';

import { CircleCheck, FileSearch, Info, Upload } from 'lucide-react';
import { type DragEvent, type FormEvent, useId, useState, useTransition } from 'react';
import { Hash } from '@/components/hash';
import { Alert, Button, Card, CardBody, DetailList, FormError, Input, cx } from '@/components/ui';
import { api, errorMessage } from '@/lib/client-api';
import { normalizeSha256, sha256Hex } from '@/lib/file-hash';
import { humanize } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { plotPlace, plotTitle } from '@/lib/plot';
import type { DocumentVerification } from '@/lib/types';

interface Checked {
  fileName: string | null;
  fileSize: number | null;
  result: DocumentVerification;
}

export function VerifyDocument() {
  const { t } = useI18n();
  const inputId = useId();
  const [pending, startTransition] = useTransition();
  const [dragging, setDragging] = useState(false);
  const [pasted, setPasted] = useState('');
  const [checked, setChecked] = useState<Checked | null>(null);
  const [error, setError] = useState<string | null>(null);

  function lookUp(sha256: string, file: File | null) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await api<DocumentVerification>(`/verify/documents/${sha256}`);
        setChecked({ fileName: file?.name ?? null, fileSize: file?.size ?? null, result });
      } catch (caught) {
        setChecked(null);
        setError(errorMessage(caught, t));
      }
    });
  }

  async function checkFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      lookUp(await sha256Hex(file), file);
    } catch {
      setError(t.verify.unreadable);
    }
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    void checkFile(event.dataTransfer.files[0]);
  }

  function onPaste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const sha256 = normalizeSha256(pasted);
    if (!sha256) {
      setError(t.verify.invalidHash);
      return;
    }
    lookUp(sha256, null);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardBody className="space-y-5">
          <label
            htmlFor={inputId}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cx(
              'flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors',
              dragging
                ? 'border-brand-500 bg-brand-50'
                : 'border-stone-300 hover:border-brand-500 hover:bg-stone-50',
            )}
          >
            <Upload className="h-7 w-7 text-brand-700" aria-hidden />
            <span className="mt-3 text-sm font-semibold text-stone-900">{t.verify.choose}</span>
            <span className="mt-1 text-xs text-stone-500">{t.verify.chooseNote}</span>
            <input
              id={inputId}
              type="file"
              className="sr-only"
              onChange={(event) => {
                void checkFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </label>

          <form onSubmit={onPaste} className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="sha256" className="sr-only">
              {t.verify.pasteLabel}
            </label>
            <Input
              id="sha256"
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              placeholder={t.verify.pastePlaceholder}
              spellCheck={false}
              autoComplete="off"
              className="font-mono text-[13px]"
            />
            <Button type="submit" variant="secondary" disabled={!pasted.trim()}>
              {t.verify.lookUp}
            </Button>
          </form>
          {pending && (
            <p role="status" className="text-sm text-stone-500">
              {t.verify.checking}
            </p>
          )}
          <FormError message={error} />
        </CardBody>
      </Card>

      {checked && !pending && <VerificationResult checked={checked} />}
    </div>
  );
}

function VerificationResult({ checked }: { checked: Checked }) {
  const { t, f } = useI18n();
  const { result, fileName, fileSize } = checked;
  // The ledger stores the type as text; show the translated name when it is one this registry knows.
  const ledgerType = (docType: string) =>
    (t.enums.documentType as Record<string, string>)[docType] ?? humanize(docType);
  const subject = fileName ? (
    <>
      <span className="font-medium">{fileName}</span>
      {fileSize !== null && <span className="text-stone-500"> ({f.bytes(fileSize)})</span>}
    </>
  ) : (
    t.verify.thisFingerprint
  );

  if (!result.anchored) {
    return (
      <Card>
        <CardBody className="space-y-4">
          <Alert tone="warning" title={t.verify.noRecordTitle}>
            {subject}
            {t.verify.noRecordText}
          </Alert>
          <DetailList
            className="-mx-5"
            items={[{ label: 'SHA-256', value: <Hash value={result.sha256} full /> }]}
          />
        </CardBody>
      </Card>
    );
  }

  const { registry, ledger } = result;
  return (
    <Card>
      <CardBody className="space-y-4">
        <Alert tone="success" title={t.verify.matchTitle}>
          {subject}
          {t.verify.matchText(ledger ? f.dateTime(ledger.recordedAt) : null)}
        </Alert>
        <div className="grid gap-6 md:grid-cols-2">
          <section aria-labelledby="registry-record">
            <h2 id="registry-record" className="flex items-center gap-2 text-sm font-semibold text-stone-900">
              <FileSearch className="h-4 w-4 text-brand-700" aria-hidden /> {t.verify.registryRecord}
            </h2>
            {registry ? (
              <DetailList
                className="-mx-5 mt-2"
                items={[
                  { label: t.verify.documentType, value: t.enums.documentType[registry.docType] },
                  {
                    label: t.verify.plot,
                    value: plotTitle(registry.parcel, t, f),
                    hint: plotPlace(registry.parcel, t, f),
                  },
                  { label: t.verify.anchored, value: f.dateTime(registry.anchoredAt) },
                  {
                    label: t.verify.ledgerTransaction,
                    value: <Hash value={registry.anchoredTxHash} label={t.common.copyTransaction} />,
                  },
                  { label: t.verify.block, value: f.count(registry.anchoredBlock) },
                ]}
              />
            ) : (
              <p className="mt-2 text-sm text-stone-600">{t.verify.noRegistryRecord}</p>
            )}
          </section>
          {ledger && (
            <section aria-labelledby="ledger-record">
              <h2 id="ledger-record" className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <CircleCheck className="h-4 w-4 text-brand-700" aria-hidden /> {t.verify.ledgerRecord}
              </h2>
              <DetailList
                className="-mx-5 mt-2"
                items={[
                  { label: t.verify.documentType, value: ledgerType(ledger.docType) },
                  { label: t.verify.parcelLedgerId, value: <Hash value={ledger.parcelOnchainId} /> },
                  { label: t.verify.recordedBy, value: <Hash value={ledger.recordedBy} keep={4} /> },
                  { label: t.verify.recorded, value: f.dateTime(ledger.recordedAt) },
                ]}
              />
            </section>
          )}
        </div>
        <DetailList
          className="-mx-5 border-t border-stone-100"
          items={[{ label: 'SHA-256', value: <Hash value={result.sha256} full /> }]}
        />
        <p className="flex items-start gap-2 text-xs text-stone-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          {t.verify.matchNote}
        </p>
      </CardBody>
    </Card>
  );
}
