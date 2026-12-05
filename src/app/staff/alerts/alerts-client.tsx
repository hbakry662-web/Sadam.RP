'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, ScanSearch, Wrench, CheckCircle2, XCircle, ArrowLeftRight } from 'lucide-react';
import Link from 'next/link';
import { Modal } from '@/components/client-ui';
import { DataTable, type Column } from '@/components/data-table';
import { useToast } from '@/components/toast';
import { Badge, StatCard } from '@/components/ui';
import { fmtDateShort, fmtDateTime, ALERT_SEVERITY, ALERT_CATEGORY } from '@/lib/utils';

type Row = Record<string, unknown>;

const STATUS_TONE: Record<string, 'green' | 'red' | 'blue' | 'gold' | 'gray'> = {
  new: 'red', in_progress: 'gold', resolved: 'green', dismissed: 'gray',
};
const STATUS_LABEL: Record<string, string> = { new: 'جديد', in_progress: 'قيد المعالجة', resolved: 'تم الحل', dismissed: 'تم تجاهله' };

export function AlertsClient({ rules, stats, canHandle, canConfigure }: {
  rules: Row[]; stats: Record<string, number>; canHandle: boolean; canConfigure: boolean;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [dismissFor, setDismissFor] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/alerts/list');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);

  const scan = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/alerts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'scan' }) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('info', data.fired > 0 ? `فحص مكتمل — نشأت ${data.fired} تنبيهات جديدة` : 'فحص مكتمل — لا تنبيهات جديدة');
      load();
    } finally { setBusy(false); }
  };

  const setStatusOf = async (id: number, newStatus: string, note?: string) => {
    const res = await fetch('/api/alerts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status: newStatus, note }) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); return; }
    push('success', 'تم تحديث حالة التنبيه وتسجيلها');
    setDismissFor(null);
    load();
  };

  const filtered = rows.filter((r) => (status === 'all' || r.status === status) && (category === 'all' || r.category === category));

  const columns: Column<Row>[] = [
    {
      key: 'title', label: 'التنبيه',
      render: (r) => (
        <div className="min-w-[200px]">
          <div className="font-bold text-sm">{String(r.title)} — <span className="text-brand-700 dark:text-brand-300">{String(r.subject_label)}</span></div>
          <div className="text-xs text-ink-400 line-clamp-2">{String(r.description)}</div>
        </div>
      ),
    },
    { key: 'category', label: 'التصنيف', render: (r) => <Badge tone="blue">{ALERT_CATEGORY[String(r.category)]}</Badge> },
    { key: 'severity', label: 'الأهمية', render: (r) => <Badge tone={r.severity === 'high' ? 'red' : r.severity === 'medium' ? 'gold' : 'gray'}>{ALERT_SEVERITY[String(r.severity)]}</Badge> },
    { key: 'suggested_action', label: 'الإجراء المقترح', hideOnMobile: true, render: (r) => String(r.suggested_action ?? '—') },
    { key: 'assignee_name', label: 'المسؤول', hideOnMobile: true, render: (r) => String(r.assignee_name ?? 'غير محدد') },
    { key: 'created_at', label: 'التاريخ', hideOnMobile: true, render: (r) => fmtDateShort(String(r.created_at)) },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={STATUS_TONE[String(r.status)] ?? 'gray'}>{STATUS_LABEL[String(r.status)] ?? String(r.status)}</Badge> },
  ];

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="جديدة" value={stats.new} tone={stats.new ? 'red' : 'green'} />
        <StatCard label="قيد المعالجة" value={stats.in_progress} tone="gold" />
        <StatCard label="تم حلها" value={stats.resolved} tone="green" />
        <StatCard label="متجاهلة" value={stats.dismissed} tone="gray" />
      </div>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <select className="select w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">كل الحالات</option>
          <option value="new">جديد</option><option value="in_progress">قيد المعالجة</option>
          <option value="resolved">تم الحل</option><option value="dismissed">متجاهل</option>
        </select>
        <select className="select w-auto" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">كل التصنيفات</option>
          <option value="academic">أكاديمي</option><option value="admin">إداري</option><option value="financial">مالي</option>
        </select>
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
        {canHandle && <button className="btn-primary btn-sm" onClick={() => void scan()} disabled={busy}>{busy ? <Loader2 size={14} className="animate-spin" /> : <ScanSearch size={14} />} فحص الآن</button>}
        {canConfigure && <Link href="/staff/settings?tab=alerts" className="btn-outline btn-sm"><Wrench size={14} /> قواعد التنبيه</Link>}
      </div>
      <DataTable columns={columns} rows={filtered} searchKeys={['title', 'subject_label', 'description']} exportName="alerts"
        emptyTitle="لا توجد تنبيهات مطابقة" emptyHint="استخدم «فحص الآن» لمسح البيانات بقواعد التنبيه"
        actions={(r) => canHandle && (r.status === 'new' || r.status === 'in_progress') ? (
          <div className="flex gap-1">
            {r.status === 'new' && <button className="btn-outline btn-sm" title="بدء المعالجة" onClick={() => void setStatusOf(Number(r.id), 'in_progress')}><ArrowLeftRight size={13} /></button>}
            <button className="btn-outline btn-sm !text-ok-600" title="تم الحل" onClick={() => void setStatusOf(Number(r.id), 'resolved')}><CheckCircle2 size={13} /></button>
            <button className="btn-outline btn-sm !text-danger-600" title="تجاهل مع سبب" onClick={() => setDismissFor(r)}><XCircle size={13} /></button>
          </div>
        ) : null} />

      <Modal open={!!dismissFor} onClose={() => setDismissFor(null)} title="تجاهل التنبيه">
        <form onSubmit={(e) => { e.preventDefault(); void setStatusOf(Number(dismissFor?.id), 'dismissed', String(new FormData(e.currentTarget).get('note') ?? '')); }} className="space-y-4">
          <p className="text-sm text-ink-500">يجب تسجيل سبب التجاهل — تُحفظ العملية في سجل التنبيهات.</p>
          <textarea name="note" className="input" rows={3} required placeholder="سبب التجاهل..." />
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setDismissFor(null)}>إلغاء</button>
            <button className="btn-danger flex-1">تجاهل</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
