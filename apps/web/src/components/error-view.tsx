'use client';

import { RotateCw, TriangleExclamationPoint } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import { Button, ButtonLink, Card } from './ui';

/** Body of the error boundaries. Server errors reach the browser with a digest instead of details. */
export function ErrorView({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  const digest = error instanceof Error && 'digest' in error ? String(error.digest) : null;
  const detail = process.env.NODE_ENV === 'development' && error instanceof Error ? error.message : null;
  return (
    <Card className="mx-auto max-w-xl px-6 py-10 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-50">
        <TriangleExclamationPoint className="h-5 w-5 text-amber-600" aria-hidden />
      </div>
      <h1 className="mt-4 font-serif text-2xl font-semibold text-stone-900">{t.common.errorTitle}</h1>
      <p className="mt-2 text-sm text-stone-600">{t.common.errorText}</p>
      {detail && (
        <p className="mt-3 rounded-md bg-stone-50 px-3 py-2 font-mono text-xs text-stone-600">{detail}</p>
      )}
      {digest && <p className="mt-3 text-xs text-stone-400">{t.common.errorReference(digest)}</p>}
      <div className="mt-6 flex justify-center gap-2">
        <Button onClick={retry}>
          <RotateCw className="h-4 w-4" aria-hidden /> {t.common.tryAgain}
        </Button>
        <ButtonLink href="/" variant="secondary">
          {t.common.overview}
        </ButtonLink>
      </div>
    </Card>
  );
}
