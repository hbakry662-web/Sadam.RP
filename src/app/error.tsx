'use client';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <div className="text-5xl">⚠️</div>
      <h1 className="mt-4 text-xl font-bold text-ink-900 dark:text-ink-50">حدث خطأ غير متوقع</h1>
      <p className="mt-2 text-sm text-ink-500 max-w-md">{error.message || 'حاول مرة أخرى، وإذا استمر الخطأ تواصل مع الدعم.'}</p>
      <button onClick={reset} className="btn-primary mt-6">إعادة المحاولة</button>
    </div>
  );
}
