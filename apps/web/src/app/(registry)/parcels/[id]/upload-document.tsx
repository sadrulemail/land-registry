'use client';

import { FileUp } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import { Hash } from '@/components/hash';
import { Button, Field, FormError, Input, Select, Textarea } from '@/components/ui';
import { api } from '@/lib/client-api';
import { sha256Hex } from '@/lib/file-hash';
import { useI18n } from '@/lib/i18n/client';
import type { DocumentType, RegistryDocument } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

const ACCEPT = '.pdf,.png,.jpg,.jpeg,.tif,.tiff,application/pdf,image/png,image/jpeg,image/tiff';

export function UploadDocument({
  parcelId,
  documentTypes,
}: {
  parcelId: string;
  documentTypes: DocumentType[];
}) {
  const { t } = useI18n();
  const formRef = useRef<HTMLFormElement>(null);
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const { pending, error, setError, submit } = useSubmit();

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setFingerprint(null);
    if (!file) return;
    try {
      setFingerprint(await sha256Hex(file));
    } catch {
      setError(t.errors.fileUnreadable);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!String(form.get('description') ?? '').trim()) form.delete('description');
    submit(async () => {
      await api<RegistryDocument>(`/parcels/${parcelId}/documents`, { form });
      formRef.current?.reset();
      setFingerprint(null);
    });
  }

  return (
    <details className="group border-t border-stone-100">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium text-brand-700 hover:bg-stone-50 [&::-webkit-details-marker]:hidden">
        <FileUp className="h-4 w-4" aria-hidden />
        {t.documents.record}
        <span className="ml-auto text-xs font-normal text-stone-500 group-open:hidden">
          {t.documents.formats}
        </span>
      </summary>
      <form ref={formRef} onSubmit={onSubmit} className="space-y-4 px-5 pt-1 pb-5">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Field label={t.documents.file} htmlFor="file">
            <Input
              id="file"
              name="file"
              type="file"
              required
              accept={ACCEPT}
              onChange={onFileChange}
              className="file:mr-3 file:rounded-md file:border-0 file:bg-stone-100 file:px-2.5 file:py-1 file:text-sm file:font-medium file:text-stone-700"
            />
          </Field>
          <Field label={t.documents.type} htmlFor="docType" hint={t.documents.deedNote}>
            <Select id="docType" name="docType" required defaultValue="" aria-describedby="docType-hint">
              <option value="" disabled>
                {t.common.choose}
              </option>
              {documentTypes.map((type) => (
                <option key={type} value={type}>
                  {t.enums.documentType[type]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {fingerprint && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
            {t.documents.toBeAnchored} <Hash value={fingerprint} full />
          </p>
        )}
        <Field
          label={t.documents.description}
          htmlFor="description"
          optional={t.common.optional}
          hint={t.documents.descriptionHint}
        >
          <Textarea
            id="description"
            name="description"
            maxLength={500}
            rows={2}
            aria-describedby="description-hint"
          />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={pending}>
            {t.documents.submit}
          </Button>
          <p className="text-xs text-stone-500">{t.documents.submitNote}</p>
        </div>
        <FormError message={error} />
      </form>
    </details>
  );
}
