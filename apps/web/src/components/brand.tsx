import Link from 'next/link';
import { cx } from './ui';

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cx('h-8 w-8 shrink-0', className)}>
      <rect width="32" height="32" rx="7" fill="#164232" />
      <path d="M7 22.5 16 8l9 14.5H7Z" fill="none" stroke="#b0d6c2" strokeWidth="2" strokeLinejoin="round" />
      <path d="M11.5 22.5 16 15.2l4.5 7.3" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function Brand({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5">
      <BrandMark />
      <span className="leading-tight">
        <span
          className={cx(
            'block font-serif text-[17px] font-semibold tracking-tight',
            tone === 'light' ? 'text-white' : 'text-stone-900',
          )}
        >
          Land Registry Ledger
        </span>
        <span className={cx('block text-[11px]', tone === 'light' ? 'text-brand-200' : 'text-stone-500')}>
          Ownership evidence &amp; audit trail
        </span>
      </span>
    </Link>
  );
}
