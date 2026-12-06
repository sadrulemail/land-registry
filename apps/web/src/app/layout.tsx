import './globals.css';

import type { Metadata, Viewport } from 'next';
import {
  Inter,
  JetBrains_Mono,
  Noto_Sans_Bengali,
  Noto_Serif_Bengali,
  Source_Serif_4,
} from 'next/font/google';
import type { ReactNode } from 'react';
import { I18nProvider } from '@/lib/i18n/client';
import { htmlLang } from '@/lib/i18n/locale';
import { getI18n } from '@/lib/i18n/server';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif-face' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono-face' });
// Latin faces have no Bangla glyphs; these take over for Bangla text in the same font stacks.
const bangla = Noto_Sans_Bengali({ subsets: ['bengali'], variable: '--font-bangla' });
const banglaSerif = Noto_Serif_Bengali({ subsets: ['bengali'], variable: '--font-bangla-serif' });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: t.meta.appName, template: `%s · ${t.meta.appName}` },
    description: t.meta.description,
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: '#12362a',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { locale, t } = await getI18n();
  const fonts = [inter, serif, mono, bangla, banglaSerif].map((font) => font.variable).join(' ');
  return (
    <html lang={htmlLang(locale)} className={fonts}>
      <body className="font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow"
        >
          {t.meta.skipToContent}
        </a>
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
