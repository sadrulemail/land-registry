import { shortHash } from '@/lib/format';
import { cx } from './ui';
import { CopyButton } from './copy-button';

/** A hash, address or ledger id: shortened for reading, copied in full. */
export function Hash({
  value,
  keep = 6,
  full = false,
  label,
  className,
}: {
  value: string | null | undefined;
  keep?: number;
  /** Show the whole value, wrapping across lines. */
  full?: boolean;
  /** What the copy button does, e.g. "Copy transaction"; plain "Copy" when left out. */
  label?: string;
  className?: string;
}) {
  if (!value) return <span className="text-stone-400">—</span>;
  return (
    <span
      className={cx(
        'inline-flex max-w-full items-center gap-1 align-middle font-mono text-[12.5px] text-stone-700',
        className,
      )}
    >
      <span title={value} className={full ? 'break-all' : 'truncate'}>
        {full ? value : shortHash(value, keep)}
      </span>
      <CopyButton value={value} label={label} />
    </span>
  );
}
