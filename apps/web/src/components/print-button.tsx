'use client';

import { Printer } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import { Button } from './ui';

/** Prints the page; the print stylesheet leaves out the header, footer and buttons. */
export function PrintButton() {
  const { t } = useI18n();
  return (
    <Button variant="secondary" onClick={() => window.print()} className="print:hidden">
      <Printer className="h-4 w-4" aria-hidden /> {t.common.print}
    </Button>
  );
}
