'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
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
  const [blocked, setBlocked] = useState<{ token: string; redirect: string; name: string } | null>(null);
  const { push } = useToast();
  const router = useRouter();

  const submit = async (e?: React.FormEvent, demoEmail?: string) => {
    e?.preventDefault();
    const em = demoEmail ?? email;
    const pw = demoEmail ? 'Jeel@2026' : password;
    if (!em || !pw) { push('error', 'يرجى إدخال البريد وكلمة المرور'); return; }
    setLoading(true);
    setBlocked(null);
    try {
      const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em, password: pw }) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error || 'فشل تسجيل الدخول'); return; }
      push('success', `مرحبًا ${data.name}`);
      // تحقق أن كوكي الجلسة نجح فعلاً (قد يحجبه المتصفح داخل iframe المعاينة)
      const check = await fetch('/api/auth/check', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({ authed: false }));
      if (check.authed) {
        router.push(data.redirect);
        router.refresh();
        // احتياط: إن لم ينطلق توجيه الراوتر خلال لحظة ننتقل تنقلاً كاملاً
        setTimeout(() => { if (window.location.pathname === '/login') window.location.assign(data.redirect); }, 900);
      } else if (data.token) {
        setBlocked({ token: data.token, redirect: data.redirect, name: data.name });
      } else {
        push('error', 'تم الدخول لكن الجلسة لم تُحفظ — فعّل الكوكيز أو افتح المنصة في تبويب مستقل');
      }
    } catch {
      push('error', 'تعذر الاتصال بالخادم');
    } finally { setLoading(false); }
  };

  return (
    <div className="w-full max-w-md fade-in">
      {blocked && (
        <div className="card card-pad mb-4 border-gold-400 dark:border-gold-600">
          <h2 className="font-extrabold text-sm mb-2">🎉 أهلًا {blocked.name} — تم تأكيد حسابك</h2>
          <p className="text-xs text-ink-500 leading-relaxed mb-3">
            متصفحك يحجب حفظ الجلسة داخل نافذة المعاينة المدمجة (كوكيز الطرف الثالث). اضغط الزر لفتح لوحتك في تبويب مستقل — سيعمل هناك بشكل كامل ومستقر:
          </p>
          <a className="btn-primary w-full" href={`/api/auth/exchange?t=${encodeURIComponent(blocked.token)}&r=${encodeURIComponent(blocked.redirect)}`} target="_blank" rel="noopener noreferrer">
            افتح لوحتك في تبويب جديد ↗
          </a>
          <p className="mt-2 text-[11px] text-ink-400 leading-relaxed">
            أو فعّل «الكوكيز» لهذا الموقع في إعدادات المتصفح ثم أعد الدخول لتعمل المعاينة المدمجة تلقائيًا.
          </p>
        </div>
      )}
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
