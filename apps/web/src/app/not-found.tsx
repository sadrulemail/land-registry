import { MapPinned } from 'lucide-react';
import type { Metadata } from 'next';
import { ButtonLink, Card, EmptyState } from '@/components/ui';
import { getI18n } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.common.notFoundMeta };
}

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <main id="main" className="px-4 py-16">
      <Card className="mx-auto max-w-xl">
        <EmptyState
          icon={MapPinned}
          title={t.common.notFoundTitle}
          description={t.common.notFoundText}
          action={
            <ButtonLink href="/" variant="secondary">
              {t.common.backToOverview}
            </ButtonLink>
          }
        />
      </Card>
    </main>
  );
}
