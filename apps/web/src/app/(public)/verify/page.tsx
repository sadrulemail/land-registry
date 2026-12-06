import type { Metadata } from 'next';
import { LegalNotice } from '@/components/legal-notice';
import { PageHeader } from '@/components/ui';
import { getI18n } from '@/lib/i18n/server';
import { VerifyDocument } from './verify-document';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.verify.title, description: t.verify.metaDescription };
}

export default async function VerifyPage() {
  const { t } = await getI18n();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow={t.verify.eyebrow} title={t.verify.title} description={t.verify.description} />
      <VerifyDocument />
      <LegalNotice className="mt-8" />
    </div>
  );
}
