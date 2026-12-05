'use client';
import { useState } from 'react';
import { Send, Loader2, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/components/toast';

export function ApplyForm({ branches, levels }: { branches: Array<{ id: number; name: string }>; levels: Array<{ id: number; name: string }> }) {
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const { push } = useToast();

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const body = Object.fromEntries(fd.entries());
    try {
      const res = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error || 'فشل إرسال الطلب'); return; }
      setDone(true);
    } catch { push('error', 'تعذر الاتصال'); }
    finally { setLoading(false); }
  };

  if (done) {
    return (
      <div className="card card-pad text-center fade-in">
        <CheckCircle2 className="mx-auto text-brand-700 dark:text-brand-300" size={44} />
        <h2 className="mt-4 text-xl font-extrabold text-ink-900 dark:text-ink-50">تم استلام طلبك بنجاح</h2>
        <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">سيتواصل معك قسم القبول على الرقم المسجل خلال أيام العمل القادمة. جعل الله ما قدمته في ميزان حسناتك.</p>
        <a href="/" className="btn-outline mt-6">العودة للرئيسية</a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card card-pad space-y-5">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="label">اسم الطالب *</label>
          <input name="applicant_name" className="input" required placeholder="الاسم الثلاثي أو الرباعي" />
        </div>
        <div>
          <label className="label">النوع</label>
          <select name="gender" className="select"><option value="male">ذكر</option><option value="female">أنثى</option></select>
        </div>
        <div>
          <label className="label">تاريخ الميلاد</label>
          <input name="birth_date" type="date" className="input" />
        </div>
        <div>
          <label className="label">اسم ولي الأمر *</label>
          <input name="parent_name" className="input" required />
        </div>
        <div>
          <label className="label">هاتف ولي الأمر *</label>
          <input name="parent_phone" className="input" dir="ltr" required placeholder="+20 ..." />
        </div>
        <div>
          <label className="label">بريد ولي الأمر</label>
          <input name="parent_email" type="email" className="input" dir="ltr" />
        </div>
        <div>
          <label className="label">المستوى المطلوب</label>
          <select name="level_id" className="select">
            <option value="">— اختر المستوى —</option>
            {levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">الفرع المطلوب</label>
          <select name="branch_id" className="select">
            <option value="">— اختر الفرع —</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">أوقات الدراسة المناسبة</label>
          <input name="preferred_times" className="input" placeholder="مثال: بعد العصر 16:00" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">ملاحظات (مستوى الطالب الحالي، برامج مطلوبة...)</label>
          <textarea name="notes" className="input" rows={3} />
        </div>
      </div>
      <button className="btn-primary w-full" disabled={loading}>
        {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} إرسال الطلب
      </button>
      <p className="text-[11px] text-ink-400 text-center">عند إرسال الطلب توافق على أن تستخدم المؤسسة بيانات التواصل لأغراض القبول فقط.</p>
    </form>
  );
}
