'use client';
import { useCallback, useEffect, useState } from 'react';
import { Plus, Loader2, RefreshCw } from 'lucide-react';
import { DataTable, type Column } from '@/components/data-table';
import { Modal } from '@/components/client-ui';
import { useToast } from '@/components/toast';
import { Badge } from '@/components/ui';
import { fmtDateShort, fmtMoney, SUB_PERIODS } from '@/lib/utils';

type Row = Record<string, unknown>;

export function SubscriptionsClient({ students, plans, branches, canManage }: {
  students: Array<{ id: number; name: string }>;
  plans: Array<{ id: number; name: string; period: string; price: number }>;
  branches: Array<{ id: number; name: string }>; canManage: boolean;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/finance/subscriptions');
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
      const res = await fetch('/api/finance/subscriptions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', `تم تفعيل الاشتراك حتى ${data.end}`);
      setAddOpen(false);
      load();
    } finally { setBusy(false); }
  };

  const columns: Column<Row>[] = [
    { key: 'student_name', label: 'الطالب', render: (r) => <b>{String(r.student_name)}</b> },
    { key: 'plan_name', label: 'الباقة', hideOnMobile: true, render: (r) => String(r.plan_name ?? '—') },
    { key: 'branch_name', label: 'الفرع', hideOnMobile: true, render: (r) => String(r.branch_name ?? '—') },
    { key: 'start_date', label: 'البداية', render: (r) => fmtDateShort(String(r.start_date)) },
    { key: 'end_date', label: 'النهاية', render: (r) => fmtDateShort(String(r.end_date)) },
    { key: 'amount', label: 'القيمة', render: (r) => fmtMoney(Number(r.amount)) },
    { key: 'payment_status', label: 'الدفع', render: (r) => <Badge tone={r.payment_status === 'paid' ? 'green' : r.payment_status === 'partial' ? 'gold' : 'red'}>{r.payment_status === 'paid' ? 'مسدد' : r.payment_status === 'partial' ? 'جزئي' : 'غير مسدد'}</Badge> },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'active' ? 'green' : 'gray'}>{r.status === 'active' ? 'نشط' : 'منتهي'}</Badge> },
  ];

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
        <div className="flex-1" />
        {canManage && <button className="btn-primary btn-sm" onClick={() => setAddOpen(true)}><Plus size={14} /> اشتراك جديد</button>}
      </div>
      {loading ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div> : (
        <DataTable columns={columns} rows={rows} searchKeys={['student_name', 'plan_name']} exportName="subscriptions" emptyTitle="لا توجد اشتراكات" />
      )}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="اشتراك جديد">
        <form onSubmit={create} className="space-y-4">
          <div><label className="label">الطالب *</label>
            <select name="student_id" className="select" required><option value="">— اختر —</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </div>
          <div><label className="label">الباقة</label>
            <select name="plan_id" className="select" onChange={(e) => {
              const p = plans.find((x) => String(x.id) === e.target.value);
              const form = e.currentTarget.form;
              if (p && form) (form.elements.namedItem('amount') as HTMLInputElement).value = String(p.price);
            }}>
              <option value="">— اختر —</option>
              {plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({SUB_PERIODS[p.period]}) — {p.price}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">قيمة الاشتراك *</label><input name="amount" type="number" step="0.01" min="1" className="input" required /></div>
            <div><label className="label">الفرع</label><select name="branch_id" className="select"><option value="">—</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
            <div><label className="label">تاريخ البداية</label><input name="start_date" type="date" className="input" /></div>
            <div><label className="label">المدة</label><select name="period" className="select">{Object.entries(SUB_PERIODS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setAddOpen(false)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} تفعيل</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
