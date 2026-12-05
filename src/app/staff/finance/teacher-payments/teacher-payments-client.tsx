'use client';
import { useCallback, useEffect, useState } from 'react';
import { Plus, Loader2, RefreshCw, Banknote } from 'lucide-react';
import { DataTable, type Column } from '@/components/data-table';
import { Modal, useConfirm } from '@/components/client-ui';
import { useToast } from '@/components/toast';
import { Badge } from '@/components/ui';
import { fmtDateShort, fmtMoney } from '@/lib/utils';

type Row = Record<string, unknown>;

export function TeacherPaymentsClient({ teachers }: { teachers: Array<{ id: number; name: string }> }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();
  const confirm = useConfirm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/finance/teacher-payments');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch('/api/finance/teacher-payments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تم تسجيل المستحق');
      setAddOpen(false);
      load();
    } finally { setBusy(false); }
  };

  const pay = async (row: Row) => {
    if (!await confirm({ title: `تأكيد صرف مستحق ${String(row.teacher_name)}؟`, message: `المبلغ ${fmtMoney(Number(row.amount))} — سيُسجل باسمك في سجل التدقيق.` })) return;
    const res = await fetch('/api/finance/teacher-payments', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: row.id }) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); return; }
    push('success', 'تم تسجيل الصرف وإشعار المعلم');
    load();
  };

  const columns: Column<Row>[] = [
    { key: 'teacher_name', label: 'المعلم', render: (r) => <b>{String(r.teacher_name)}</b> },
    { key: 'period_label', label: 'الفترة', hideOnMobile: true, render: (r) => String(r.period_label ?? '—') },
    { key: 'type', label: 'النوع', render: (r) => r.type === 'bonus' ? 'مكافأة' : 'راتب' },
    { key: 'amount', label: 'المبلغ', render: (r) => fmtMoney(Number(r.amount)) },
    { key: 'paid_at', label: 'تاريخ الصرف', hideOnMobile: true, render: (r) => r.paid_at ? fmtDateShort(String(r.paid_at)) : '—' },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'paid' ? 'green' : 'red'}>{r.status === 'paid' ? 'مدفوع' : 'مستحق'}</Badge> },
  ];

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
        <div className="flex-1" />
        <button className="btn-primary btn-sm" onClick={() => setAddOpen(true)}><Plus size={14} /> تسجيل مستحق</button>
      </div>
      {loading ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div> : (
        <DataTable columns={columns} rows={rows} searchKeys={['teacher_name']} exportName="teacher-payments"
          emptyTitle="لا توجد سجلات" actions={(r) => r.status === 'due' ? (
            <button className="btn-icon !h-8 !w-8 text-ok-600" title="تسجيل الصرف" onClick={() => void pay(r)}><Banknote size={15} /></button>
          ) : null} />
      )}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="تسجيل مستحق معلم">
        <form onSubmit={create} className="space-y-4">
          <div><label className="label">المعلم *</label>
            <select name="teacher_id" className="select" required><option value="">— اختر —</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">المبلغ *</label><input name="amount" type="number" step="0.01" min="1" className="input" required /></div>
            <div><label className="label">النوع</label><select name="type" className="select"><option value="salary">راتب</option><option value="bonus">مكافأة</option></select></div>
            <div><label className="label">الفترة</label><input name="period_label" className="input" placeholder="مثال: ديسمبر 2026" /></div>
            <div><label className="label">الحالة</label><select name="status" className="select"><option value="due">مستحق</option><option value="paid">مدفوع</option></select></div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setAddOpen(false)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} حفظ</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
