import type { Metadata } from 'next';
import '@fontsource-variable/cairo';
import '@fontsource/tajawal/400.css';
import '@fontsource/tajawal/500.css';
import '@fontsource/tajawal/700.css';
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
import './globals.css';
import { ToastProvider } from '@/components/toast';
import { TokenBridge } from '@/components/token-bridge';

export const metadata: Metadata = {
  title: { default: 'جيل القرآن — Jeel Al-Quran', template: '%s | جيل القرآن' },
  description: 'نظام إدارة مؤسسة تعليمية قرآنية متكامل — جيل يتلو القرآن، ويتعلمه، ويعمل به',
};

const themeScript = `try{const t=localStorage.getItem('jeel-theme');if(t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans">
        <ToastProvider>{children}</ToastProvider>
        <TokenBridge />
      </body>
    </html>
  );
}
