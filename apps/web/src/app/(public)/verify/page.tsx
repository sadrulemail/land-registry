import type { Metadata } from 'next';
import { LegalNotice } from '@/components/legal-notice';
import { PageHeader } from '@/components/ui';
import { VerifyDocument } from './verify-document';

export const metadata: Metadata = {
  title: 'Verify a document',
  description: 'Check whether a file is exactly the document recorded in the land registry.',
};

export default function VerifyPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Public verification"
        title="Verify a document"
        description="Check whether a deed, survey or other file is exactly the one recorded in the registry. The file is fingerprinted in your browser and never leaves your device; only its SHA-256 fingerprint is looked up."
      />
      <VerifyDocument />
      <LegalNotice className="mt-8" />
    </div>
  );
}
