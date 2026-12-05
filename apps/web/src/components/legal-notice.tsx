import { LEGAL_NOTICE } from '@landreg/contracts';
import { Scale } from 'lucide-react';
import { cx } from './ui';

/** States, wherever ledger evidence is shown, that it is not proof of legal title. */
export function LegalNotice({ className }: { className?: string }) {
  return (
    <aside
      aria-label="Legal notice"
      className={cx(
        'flex gap-3 rounded-lg border border-stone-300 bg-stone-50 px-4 py-3 text-xs leading-relaxed text-stone-600',
        className,
      )}
    >
      <Scale className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" aria-hidden />
      <p>
        <strong className="font-semibold text-stone-800">Evidence, not title. </strong>
        {LEGAL_NOTICE}
      </p>
    </aside>
  );
}
