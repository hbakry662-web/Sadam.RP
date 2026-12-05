import Link from 'next/link';
import { get } from '@/lib/db';
import { VerifyClient } from './verify-client';
import { ShieldCheck, ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return (
    <div className="min-h-screen bg-ink-50 dark:bg-ink-900 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-ink-500 hover:text-brand-700 mb-6">
          <ArrowLeft size={16} /> الرئيسية
        </Link>
        <div className="text-center mb-6">
          <span className="inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-700 text-gold-400 shadow-pop"><ShieldCheck size={28} /></span>
          <h1 className="mt-4 text-2xl font-extrabold text-ink-900 dark:text-ink-50">التحقق من الشهادات</h1>
          <p className="text-sm text-ink-500 dark:text-ink-300 mt-1">أدخل رقم الشهادة للتحقق من صحتها — مؤسسة جيل القرآن</p>
        </div>
        <VerifyClient initialCode={code ?? ''} />
      </div>
    </div>
  );
}
