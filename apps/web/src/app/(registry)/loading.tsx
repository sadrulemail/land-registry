'use client';

import { useI18n } from '@/lib/i18n/client';

export default function Loading() {
  const { t } = useI18n();
  return (
    <div role="status" className="animate-pulse space-y-6">
      <span className="sr-only">{t.meta.loading}</span>
      <div className="space-y-3">
        <div className="h-3 w-32 rounded bg-stone-200" />
        <div className="h-8 w-72 rounded bg-stone-200" />
        <div className="h-4 w-96 max-w-full rounded bg-stone-200" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className="h-24 rounded-xl border border-stone-200 bg-white" />
        ))}
      </div>
      <div className="h-72 rounded-xl border border-stone-200 bg-white" />
    </div>
  );
}
