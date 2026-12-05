'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Check, X, UserPlus, AlertCircle } from 'lucide-react';
import { DataTable, type Column } from '@/components/data-table';
import { Modal } from '@/components/client-ui';
import { useToast } from '@/components/toast';
import { Badge } from '@/components/ui';
import { fmtDateShort, APPLICATION_STATUS } from '@/lib/utils';

type Row = Record<string, unknown>;

const STATUS_TONE: Record<string, 'green' | 'red' | 'blue' | 'gold' | 'gray'> = {
  new: 'blue', in_review: 'gold', accepted: 'green', rejected: 'red', needs_info: 'gray',
};

export function EnrollmentClient({ branches, canManage }: { branches: Array<{ id: number; name: string }>; canManage: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [convert, setConvert] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/enrollment');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);

  const setStatus = async (id: number, status: string) => {
    const res = await fetch(`/api/enrollment/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'status', status }) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); return; }
    push('success', 'تم تحديث حالة الطلب');
    load();
  };

  const doConvert = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch(`/api/enrollment/${convert?.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'convert', ...body }) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', `تم إنشاء الطالب — بريد الدخول: ${data.email} وكلمة مرور مؤقتة: ${data.temp_password}`);
      setConvert(null);
      load();
    } finally { setBusy(false); }
  };

  const columns: Column<Row>[] = [
    { key: 'applicant_name', label: 'الطالب', render: (r) => <b>{String(r.applicant_name)}</b> },
    { key: 'parent_name', label: 'ولي الأمر', hideOnMobile: true, render: (r) => `${String(r.parent_name)} — ${String(r.parent_phone)}` },
    { key: 'branch_name', label: 'الفرع', hideOnMobile: true, render: (r) => String(r.branch_name ?? '—') },
    { key: 'preferred_times', label: 'الأوقات المناسبة', hideOnMobile: true, render: (r) => String(r.preferred_times ?? '—') },
    { key: 'created_at', label: 'التاريخ', hideOnMobile: true, render: (r) => fmtDateShort(String(r.created_at)) },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={STATUS_TONE[String(r.status)] ?? 'gray'}>{APPLICATION_STATUS[String(r.status)] ?? String(r.status)}</Badge> },
    { key: 'converted', label: 'التحويل', hideOnMobile: true, render: (r) => r.converted_student_id ? <Badge tone="green">طالب رسمي</Badge> : '—' },
  ];

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
      </div>
      <DataTable columns={columns} rows={rows} searchKeys={['applicant_name', 'parent_name']} exportName="enrollment"
        emptyTitle="لا توجد طلبات تسجيل"
        actions={(r) => canManage && !r.converted_student_id ? (
          <div className="flex gap-1">
            <button className="btn-outline btn-sm" onClick={() => void setStatus(Number(r.id), 'in_review')} title="قيد المراجعة"><AlertCircle size={13} /></button>
            <button className="btn-outline btn-sm !text-ok-600" onClick={() => void setStatus(Number(r.id), 'accepted')} title="قبول"><Check size={13} /></button>
            <button className="btn-outline btn-sm !text-danger-600" onClick={() => void setStatus(Number(r.id), 'rejected')} title="رفض"><X size={13} /></button>
            {r.status === 'accepted' && (
              <button className="btn-primary btn-sm" onClick={() => setConvert(r)}><UserPlus size={13} /> تحويل لطالب</button>
            )}
          </div>
        ) : null} />

      <Modal open={!!convert} onClose={() => setConvert(null)} title={`تحويل «${convert ? String(convert.applicant_name) : ''}» إلى طالب رسمي`}>
        <form onSubmit={doConvert} className="space-y-4">
          <p className="text-sm text-ink-500">سيُنشأ حساب دخول للطالب، وإذا وُجد بريد ولي الأمر في الطلب فسيُنشأ حساب ولي أمر ويربط بالطالب تلقائيًا.</p>
          <div><label className="label">بريد الدخول للطالب *</label><input name="email" type="email" className="input" dir="ltr" required placeholder="student@example.com" /></div>
          <div><label className="label">كلمة مرور مؤقتة</label><input name="password" className="input" dir="ltr" defaultValue="Jeel@2026" /></div>
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setConvert(null)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} إنشاء الملف</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
