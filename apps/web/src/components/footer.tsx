import { LEGAL_NOTICE } from '@landreg/contracts';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-stone-200 bg-white/60 print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-4 px-4 py-6 text-xs text-stone-500 sm:px-6">
        <p className="max-w-3xl leading-relaxed">
          <strong className="font-semibold text-stone-700">Legal notice. </strong>
          {LEGAL_NOTICE}
        </p>
        <nav aria-label="Footer" className="flex gap-4">
          <Link href="/verify" className="hover:text-stone-900">
            Verify a document
          </Link>
          <a href="/api/docs" className="hover:text-stone-900">
            API reference
          </a>
        </nav>
      </div>
    </footer>
  );
}
