'use client';
import { useState } from 'react';
import { LogIn, Loader2, UserRound } from 'lucide-react';
import { useToast } from '@/components/toast';

const ROLE_LABEL: Record<string, string> = {
  super_admin: 'المدير العام', admin: 'مسؤول إداري', supervisor: 'مشرف أكاديمي', accountant: 'محاسب',
  branch_manager: 'مدير فرع', teacher: 'معلم', student: 'طالب', parent: 'ولي أمر',
};

export function LoginForm({ accounts }: { accounts: Array<{ email: string; role: string }> }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { push } = useToast();

  const submit = async (e?: React.FormEvent, demoEmail?: string) => {
    e?.preventDefault();
    const em = demoEmail ?? email;
    const pw = demoEmail ? 'Jeel@2026' : password;
    if (!em || !pw) { push('error', 'يرجى إدخال البريد وكلمة المرور'); return; }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em, password: pw }) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error || 'فشل تسجيل الدخول'); return; }
      push('success', `مرحبًا ${data.name} — جارٍ فتح لوحتك...`);
      // خزّن رمز الجلسة محليًا: يعمل حتى لو حجب المتصفح الكوكيز داخل iframe المعاينة
      try {
        sessionStorage.setItem('jeel_t', data.token);
        localStorage.setItem('jeel_t', data.token);
      } catch { /* تخزين غير متاح — يكفي ?_t في رابط الانتقال */ }
      // انتقال كامل بكامل الصفحة مع الرمز؛ الوسيط يحوله لجلسة والجسر يواصل تفعيله
      setTimeout(() => { window.location.assign(`${data.redirect}?_t=${encodeURIComponent(data.token)}`); }, 600);
    } catch {
      push('error', 'تعذر الاتصال بالخادم');
    } finally { setLoading(false); }
  };

  return (
    <div className="w-full max-w-md fade-in">
      <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-700 text-gold-400 text-xl font-black shadow-pop">ق</span>
        <div>
          <div className="text-xl font-extrabold text-ink-900 dark:text-ink-50">جيل القرآن</div>
          <div className="text-xs text-ink-400">Jeel Al-Quran</div>
        </div>
      </div>
      <div className="card card-pad">
        <h1 className="text-xl font-extrabold text-ink-900 dark:text-ink-50">تسجيل الدخول</h1>
        <p className="text-sm text-ink-500 dark:text-ink-300 mt-1 mb-6">ادخل ببيانات حسابك للوصول إلى لوحتك المخصصة</p>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="email">البريد الإلكتروني</label>
            <input id="email" type="email" className="input" dir="ltr" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="user@example.com" required />
          </div>
          <div>
            <label className="label" htmlFor="password">كلمة المرور</label>
            <input id="password" type="password" className="input" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />} دخول
          </button>
        </form>
        <p className="mt-4 text-xs text-ink-400 text-center leading-relaxed">
          نسيت كلمة المرور؟ تواصل مع إدارة المؤسسة لإعادة تعيينها.<br />
          <a href="/verify" className="text-brand-700 dark:text-brand-300 font-semibold hover:underline">تحقق من صحة شهادة ←</a>
        </p>
      </div>

      {accounts.length > 0 && (
        <div className="card card-pad mt-4 border-dashed">
          <div className="flex items-center gap-2 mb-3 text-info-600 dark:text-info-500 text-sm font-bold">
            <UserRound size={16} /> حسابات تجريبية (بيانات وهمية للاختبار)
          </div>
          <div className="grid grid-cols-2 gap-2">
            {accounts.map((a) => (
              <button key={a.email} onClick={() => submit(undefined, a.email)} className="btn-outline btn-sm justify-start" dir="ltr" title={a.email}>
                <span className="truncate">{ROLE_LABEL[a.role] ?? a.role}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-ink-400 leading-relaxed">
            كلمة المرور لجميع الحسابات التجريبية: <span className="font-mono font-bold" dir="ltr">Jeel@2026</span> — يُعطل هذا القسم تلقائيًا في بيئة الإنتاج عبر إعدادات النظام.
          </p>
        </div>
      )}
      <p className="mt-6 text-center text-xs text-ink-400">
        <a href="/apply" className="hover:text-brand-700 dark:hover:text-brand-300 font-semibold">تقديم طلب تسجيل طالب جديد ←</a>
      </p>
    </div>
  );
}
