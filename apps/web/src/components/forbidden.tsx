import { ShieldX } from 'lucide-react';
import { getI18n } from '@/lib/i18n/server';
import { ButtonLink, Card, EmptyState } from './ui';

/** Shown when a signed-in user opens a page their role cannot use. The API refuses the data as well. */
export async function Forbidden() {
  const { t } = await getI18n();
  return (
    <Card>
      <EmptyState
        icon={ShieldX}
        titleAs="h1"
        title={t.common.forbiddenTitle}
        description={t.common.forbiddenText}
        action={
          <ButtonLink href="/" variant="secondary">
            {t.common.backToOverview}
          </ButtonLink>
        }
      />
    </Card>
  );
}
