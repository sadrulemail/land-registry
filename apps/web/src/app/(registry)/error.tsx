'use client';

import { ErrorView } from '@/components/error-view';

export default function RegistryError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="py-8">
      <ErrorView error={error} retry={retry} />
    </div>
  );
}
