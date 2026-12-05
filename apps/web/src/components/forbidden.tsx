import { ShieldX } from 'lucide-react';
import { ButtonLink, Card, EmptyState } from './ui';

/** Shown when a signed-in user opens a page their role cannot use. The API refuses the data as well. */
export function Forbidden({ what }: { what: string }) {
  return (
    <Card>
      <EmptyState
        icon={ShieldX}
        title="Not available for your role"
        description={`Your role cannot open ${what}. Ask an administrator if your work needs it.`}
        action={
          <ButtonLink href="/" variant="secondary">
            Back to overview
          </ButtonLink>
        }
      />
    </Card>
  );
}
