'use client';
import { useCallback, useEffect, useState } from 'react';
import { Plus, Loader2, RefreshCw, KeyRound, PowerOff, Power } from 'lucide-react';
import { Modal, useConfirm } from '@/components/client-ui';
import { DataTable, type Column } from '@/components/data-table';
import { useToast } from '@/components/toast';
import { Avatar, Badge } from '@/components/ui';
import { fmtDateShort, fmtDateTime } from '@/lib/utils';
import { ROLE_LABEL } from '@/lib/rbac-labels';

type Row = Record<string, unknown>;

export function UsersClient({ branches }: { branches: Array<{ id: number; name: string }> }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [resetFor, setResetFor] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();
  const confirm = useConfirm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/users/list');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);

  const createUser = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', `تم إنشاء الحساب (${data.roleLabel}) — كلمة مرور مؤقتة: ${data.temp_password}`);
      setAddOpen(false);
      load();
    } finally { setBusy(false); }
  };

  const toggle = async (row: Row) => {
    const suspending = row.status === 'active';
    if (suspending && !await confirm({ title: `إيقاف حساب ${String(row.name)}؟`, message: 'لن يستطيع الدخول حتى إعادة التفعيل.', danger: true, confirmText: 'إيقاف' })) return;
    const res = await fetch(`/api/users/${row.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: suspending ? 'suspended' : 'active' }) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); return; }
    push('success', suspending ? 'تم إيقاف الحساب' : 'تم التفعيل');
    load();
  };

  const resetPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch(`/api/users/${resetFor?.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تم تعيين كلمة المرور الجديدة وإنهاء جلساته');
      setResetFor(null);
    } finally { setBusy(false); }
  };

  const columns: Column<Row>[] = [
    {
      key: 'name', label: 'المستخدم', sortVal: (r) => String(r.name),
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={String(r.name)} size={8} />
          <div>
            <div className="font-bold">{String(r.name)}</div>
            <div className="text-xs text-ink-400" dir="ltr">{String(r.email)}</div>
          </div>
        </div>
      ),
    },
    { key: 'role', label: 'الدور', render: (r) => <Badge tone={['super_admin', 'admin'].includes(String(r.role)) ? 'red' : ['supervisor', 'accountant', 'branch_manager'].includes(String(r.role)) ? 'gold' : 'blue'}>{ROLE_LABEL[String(r.role)] ?? String(r.role)}</Badge> },
    { key: 'branch_name', label: 'الفرع', hideOnMobile: true, render: (r) => String(r.branch_name ?? '—') },
    { key: 'phone', label: 'الهاتف', hideOnMobile: true, render: (r) => <span dir="ltr">{String(r.phone ?? '—')}</span> },
    { key: 'created_at', label: 'الإنشاء', hideOnMobile: true, render: (r) => fmtDateShort(String(r.created_at)) },
    { key: 'last_login_at', label: 'آخر دخول', hideOnMobile: true, render: (r) => r.last_login_at ? fmtDateTime(String(r.last_login_at)) : 'لم يدخل بعد' },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'active' ? 'green' : 'red'}>{r.status === 'active' ? 'نشط' : 'موقوف'}</Badge> },
  ];

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
        <div className="flex-1" />
        <button className="btn-primary btn-sm" onClick={() => setAddOpen(true)}><Plus size={14} /> إنشاء حساب</button>
      </div>
      <DataTable columns={columns} rows={rows} searchKeys={['name', 'email']} exportName="users" emptyTitle="لا يوجد مستخدمون"
        actions={(r) => r.role !== 'super_admin' ? (
          <div className="flex gap-1">
            <button className="btn-icon !h-8 !w-8" title="إعادة تعيين كلمة المرور" onClick={() => setResetFor(r)}><KeyRound size={14} /></button>
            <button className="btn-icon !h-8 !w-8" title={r.status === 'active' ? 'إيقاف' : 'تفعيل'} onClick={() => void toggle(r)}>
              {r.status === 'active' ? <PowerOff size={14} className="text-danger-500" /> : <Power size={14} className="text-ok-600" />}
            </button>
          </div>
        ) : null} />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="إنشاء حساب مستخدم" wide>
        <form onSubmit={createUser} className="grid sm:grid-cols-2 gap-4">
          <div><label className="label">الاسم *</label><input name="name" className="input" required /></div>
          <div><label className="label">البريد الإلكتروني *</label><input name="email" type="email" className="input" dir="ltr" required /></div>
          <div><label className="label">الدور *</label>
            <select name="role" className="select" required>
              {Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div><label className="label">الفرع</label>
            <select name="branch_id" className="select"><option value="">—</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          </div>
          <div><label className="label">الهاتف</label><input name="phone" className="input" dir="ltr" /></div>
          <div><label className="label">كلمة مرور مؤقتة</label><input name="password" className="input" dir="ltr" defaultValue="Jeel@2026" /></div>
          <div className="sm:col-span-2 flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setAddOpen(false)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} إنشاء</button>
          </div>
          <p className="sm:col-span-2 text-xs text-ink-400">إنشاء حساب طالب أو معلم ينشئ تلقائيًا ملف الطالب/المعلم المرتبط بالحساب. الصلاحيات تُطبَّق على الخادم وقاعدة البيانات لكل عملية.</p>
        </form>
      </Modal>

      <Modal open={!!resetFor} onClose={() => setResetFor(null)} title={`إعادة تعيين كلمة المرور — ${resetFor ? String(resetFor.name) : ''}`}>
        <form onSubmit={resetPassword} className="space-y-4">
          <input name="new_password" type="text" className="input" dir="ltr" required minLength={8} defaultValue="Jeel@2026" />
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setResetFor(null)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} تعيين</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
