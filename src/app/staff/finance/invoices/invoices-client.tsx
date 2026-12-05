'use client';
import { useCallback, useEffect, useState } from 'react';
import { Plus, Loader2, RefreshCw, Printer, Wallet } from 'lucide-react';
import { DataTable, type Column } from '@/components/data-table';
import { Modal } from '@/components/client-ui';
import { useToast } from '@/components/toast';
import { Badge } from '@/components/ui';
import { fmtDateShort, fmtMoney, PAY_METHODS } from '@/lib/utils';

type Row = Record<string, unknown>;

export function InvoicesClient({ students, currency, canManage }: { students: Array<{ id: number; name: string }>; currency: string; canManage: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [payFor, setPayFor] = useState<Row | null>(null);
  const [receipt, setReceipt] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/finance/invoices');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (new URLSearchParams(window.location.search).get('add')) setAddOpen(true); }, []);

  const createInvoice = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch('/api/finance/invoices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', `تم إصدار الفاتورة ${data.number}`);
      setAddOpen(false);
      load();
    } finally { setBusy(false); }
  };

  const recordPayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const fd = new FormData(e.currentTarget);
    const body = Object.fromEntries(fd.entries());
    try {
      const res = await fetch('/api/finance/payments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', `تم تسجيل الدفعة — إيصال ${data.receipt}`);
      setPayFor(null);
      load();
    } finally { setBusy(false); }
  };

  const columns: Column<Row>[] = [
    { key: 'invoice_number', label: 'الرقم', render: (r) => <span className="font-mono text-xs" dir="ltr">{String(r.invoice_number)}</span> },
    { key: 'student_name', label: 'الطالب', render: (r) => <b>{String(r.student_name)}</b> },
    { key: 'issue_date', label: 'الإصدار', hideOnMobile: true, render: (r) => fmtDateShort(String(r.issue_date)) },
    { key: 'due_date', label: 'الاستحقاق', hideOnMobile: true, render: (r) => r.due_date ? fmtDateShort(String(r.due_date)) : '—' },
    { key: 'total', label: 'الإجمالي', render: (r) => fmtMoney(Number(r.total), String(r.currency ?? currency)) },
    { key: 'paid', label: 'المسدد', hideOnMobile: true, render: (r) => fmtMoney(Number(r.paid ?? 0), String(r.currency ?? currency)) },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'paid' ? 'green' : r.status === 'partial' ? 'gold' : r.status === 'void' ? 'gray' : 'red'}>{r.status === 'paid' ? 'مسددة' : r.status === 'partial' ? 'جزئي' : r.status === 'void' ? 'ملغاة' : 'غير مسددة'}</Badge> },
  ];

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
        <div className="flex-1" />
        {canManage && <button className="btn-primary btn-sm" onClick={() => setAddOpen(true)}><Plus size={14} /> فاتورة جديدة</button>}
      </div>
      {loading ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div> : (
        <DataTable columns={columns} rows={rows} searchKeys={['invoice_number', 'student_name']} exportName="invoices"
          emptyTitle="لا توجد فواتير" actions={(r) => canManage && r.status !== 'paid' && r.status !== 'void' ? (
            <button className="btn-icon !h-8 !w-8" title="تسجيل دفعة" onClick={() => setPayFor(r)}><Wallet size={15} /></button>
          ) : null} />
      )}

      {/* فاتورة جديدة */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="إصدار فاتورة جديدة">
        <form onSubmit={createInvoice} className="space-y-4">
          <div><label className="label">الطالب *</label>
            <select name="student_id" className="select" required><option value="">— اختر —</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">المبلغ *</label><input name="amount" type="number" step="0.01" min="1" className="input" required /></div>
            <div><label className="label">الخصم</label><input name="discount" type="number" step="0.01" min="0" defaultValue="0" className="input" /></div>
            <div><label className="label">تاريخ الاستحقاق</label><input name="due_date" type="date" className="input" /></div>
            <div><label className="label">الوصف</label><input name="description" className="input" defaultValue="رسوم الاشتراك التعليمي" /></div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setAddOpen(false)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} إصدار</button>
          </div>
        </form>
      </Modal>

      {/* تسجيل دفعة */}
      <Modal open={!!payFor} onClose={() => setPayFor(null)} title={`تسجيل دفعة — ${payFor ? String(payFor.invoice_number) : ''}`}>
        <form onSubmit={recordPayment} className="space-y-4">
          <input type="hidden" name="invoice_id" value={payFor ? String(payFor.id) : ''} />
          <input type="hidden" name="student_id" value={payFor ? String(payFor.student_id) : ''} />
          <p className="text-sm text-ink-500">الإجمالي المطلوب: <b>{payFor ? fmtMoney(Number(payFor.total), String(payFor.currency ?? currency)) : ''}</b></p>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">المبلغ المدفوع *</label><input name="amount" type="number" step="0.01" min="1" className="input" required defaultValue={payFor ? String(Number(payFor.total) - Number(payFor.paid ?? 0)) : ''} /></div>
            <div><label className="label">طريقة الدفع</label><select name="method" className="select">{Object.entries(PAY_METHODS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
            <div><label className="label">تاريخ الدفع</label><input name="paid_at" type="date" className="input" /></div>
            <div><label className="label">ملاحظة</label><input name="note" className="input" /></div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setPayFor(null)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} حفظ الدفعة</button>
          </div>
          <p className="text-xs text-ink-400">يدعم النظام الدفع الكامل والجزئي، وتتحديث حالة الفاتورة والاشتراك تلقائيًا، وتُسجل العملية باسم الموظف في سجل التدقيق.</p>
        </form>
      </Modal>
    </>
  );
}
