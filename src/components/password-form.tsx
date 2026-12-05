'use client';
import { useState } from 'react';
import { Loader2, KeyRound } from 'lucide-react';
import { useToast } from '@/components/toast';

export function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const { push } = useToast();
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const fd = new FormData(e.currentTarget);
    if (String(fd.get('next') ?? '') !== String(fd.get('confirm') ?? '')) {
      push('error', 'كلمة المرور الجديدة وتأكيدها غير متطابقين');
      setBusy(false);
      return;
    }
    const body = { current: fd.get('current'), next: fd.get('next') };
    try {
      const res = await fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تم تغيير كلمة المرور بنجاح');
      (e.target as HTMLFormElement).reset();
    } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <div><label className="label">كلمة المرور الحالية</label><input name="current" type="password" className="input" required dir="ltr" /></div>
      <div><label className="label">كلمة المرور الجديدة</label><input name="next" type="password" className="input" required minLength={8} dir="ltr" /></div>
      <div><label className="label">تأكيد الجديدة</label><input name="confirm" type="password" className="input" required minLength={8} dir="ltr" /></div>
      <button className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />} تغيير كلمة المرور</button>
    </form>
  );
}
