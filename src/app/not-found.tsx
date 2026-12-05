import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <div className="text-6xl font-black text-brand-700 dark:text-brand-300">404</div>
      <h1 className="mt-4 text-xl font-bold text-ink-900 dark:text-ink-50">الصفحة غير موجودة</h1>
      <p className="mt-2 text-sm text-ink-500">ربما تم نقل الصفحة أو أن الرابط غير صحيح.</p>
      <Link href="/" className="btn-primary mt-6">العودة للرئيسية</Link>
    </div>
  );
}
