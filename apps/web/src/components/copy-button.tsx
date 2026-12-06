'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n/client';

export function CopyButton({ value, label }: { value: string; label?: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const action = label ?? t.common.copy;

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be refused (permissions, insecure origin); the value stays selectable on screen.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={copied ? t.common.copied : action}
      aria-label={copied ? t.common.copied : `${action}: ${value}`}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-stone-400 hover:bg-stone-100 hover:text-stone-700"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden />
      )}
    </button>
  );
}
