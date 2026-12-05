import { MapPinned } from 'lucide-react';
import type { Metadata } from 'next';
import { ButtonLink, Card, EmptyState } from '@/components/ui';

export const metadata: Metadata = { title: 'Not found' };

export default function NotFound() {
  return (
    <main id="main" className="px-4 py-16">
      <Card className="mx-auto max-w-xl">
        <EmptyState
          icon={MapPinned}
          title="No record here"
          description="The page or record you asked for does not exist, or the link is incomplete."
          action={
            <ButtonLink href="/" variant="secondary">
              Back to overview
            </ButtonLink>
          }
        />
      </Card>
    </main>
  );
}
