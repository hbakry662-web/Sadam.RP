'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Loader2, RefreshCw, Ban, X } from 'lucide-react';
import { DataTable, type Column } from '@/components/data-table';
import { Modal } from '@/components/client-ui';
import { useToast } from '@/components/toast';
import { Badge } from '@/components/ui';
import { fmtDateShort, fmtTime, CLASS_TYPES } from '@/lib/utils';

type Row = Record<string, unknown>;

const TYPES = Object.entries(CLASS_TYPES).map(([v, l]) => ({ value: v, label: l }));

export function ClassesClient({ halaqat, branches }: { halaqat: Array<{ id: number; name: string; start_time: string; end_time: string }>; branches: Array<{ id: number; name: string }> }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [halaqaFilter, setHalaqaFilter] = useState('all');
  const [addOpen, setAddOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    const sp = new URLSearchParams();
    if (dateFilter) sp.set('date', dateFilter);
    if (statusFilter !== 'all') sp.set('status', statusFilter);
    if (halaqaFilter !== 'all') sp.set('halaqa', halaqaFilter);
    try {
      const res = await fetch(`/api/classes?${sp}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [dateFilter, statusFilter, halaqaFilter, push]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (new URLSearchParams(window.location.search).get('add')) setAddOpen(true); }, []);

  const submitAdd = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch('/api/classes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تمت جدولة الحصة وإشعار المعلم والطلاب');
      setAddOpen(false);
      load();
    } finally { setBusy(false); }
  };

  const cancelClass = async (row: Row) => {
    const res = await fetch(`/api/classes/${row.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'cancelled' }) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); return; }
    push('success', 'تم إلغاء الحصة وإشعار المعنيين');
    load();
  };

  const columns: Column<Row>[] = [
    { key: 'title', label: 'الحصة', render: (r) => <Link href={`/staff/classes/${r.id}`} className="font-bold hover:text-brand-700">{String(r.title)}</Link> },
    { key: 'halaqa_name', label: 'الحلقة', hideOnMobile: true, render: (r) => String(r.halaqa_name ?? '—') },
    { key: 'teacher_name', label: 'المعلم', hideOnMobile: true, render: (r) => r.teacher_name ? String(r.teacher_name) : <Badge tone="red">بلا معلم</Badge> },
    { key: 'class_type', label: 'النوع', render: (r) => CLASS_TYPES[String(r.class_type)] ?? String(r.class_type) },
    { key: 'session_date', label: 'التاريخ', sortVal: (r) => String(r.session_date), render: (r) => fmtDateShort(String(r.session_date)) },
    { key: 'time', label: 'التوقيت', hideOnMobile: true, render: (r) => <span dir="ltr">{fmtTime(String(r.start_time))}-{fmtTime(String(r.end_time))}</span> },
    { key: 'attendance_count', label: 'الحضور', hideOnMobile: true, render: (r) => r.attendance_count != null ? `${String(r.attendance_count)}/${String(r.total_students ?? 0)}` : '—' },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'completed' ? 'green' : r.status === 'cancelled' ? 'red' : 'blue'}>{r.status === 'completed' ? 'مكتملة' : r.status === 'cancelled' ? 'ملغاة' : 'مجدولة'}</Badge> },
  ];

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <input type="date" className="input w-auto" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
        <select className="select w-auto" value={halaqaFilter} onChange={(e) => setHalaqaFilter(e.target.value)}>
          <option value="all">كل الحلقات</option>{halaqat.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </select>
        <select className="select w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">كل الحالات</option><option value="scheduled">مجدولة</option><option value="completed">مكتملة</option><option value="cancelled">ملغاة</option>
        </select>
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
        <div className="flex-1" />
        <button className="btn-primary btn-sm" onClick={() => setAddOpen(true)}><Plus size={14} /> جدولة حصة</button>
      </div>
      {loading ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div> : (
        <DataTable columns={columns} rows={rows} searchKeys={['title', 'halaqa_name', 'teacher_name']} exportName="classes"
          emptyTitle="لا توجد حصص" actions={(r) => r.status === 'scheduled' ? (
            <button className="btn-icon !h-8 !w-8 text-danger-500" title="إلغاء الحصة" onClick={() => void cancelClass(r)}><Ban size={14} /></button>
          ) : null} />
      )}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="جدولة حصة جديدة" wide>
        <form onSubmit={submitAdd} className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="label">الحلقة *</label>
            <select name="halaqa_id" className="select" required onChange={(e) => {
              const h = halaqat.find((x) => String(x.id) === e.target.value);
              const form = e.currentTarget.form;
              if (h && form) { (form.elements.namedItem('start_time') as HTMLInputElement).value = h.start_time.slice(0, 5); (form.elements.namedItem('end_time') as HTMLInputElement).value = h.end_time.slice(0, 5); }
            }}>
              <option value="">— اختر الحلقة —</option>
              {halaqat.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">نوع الحصة</label>
            <select name="class_type" className="select">{TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
          </div>
          <div><label className="label">التاريخ *</label><input name="session_date" type="date" className="input" required /></div>
          <div><label className="label">العنوان (اختياري)</label><input name="title" className="input" placeholder="يُولَّد تلقائيًا من الحلقة" /></div>
          <div><label className="label">البداية</label><input name="start_time" type="time" className="input" defaultValue="16:00" /></div>
          <div><label className="label">النهاية</label><input name="end_time" type="time" className="input" defaultValue="17:30" /></div>
          <div><label className="label">رابط الاجتماع الإلكتروني</label><input name="meeting_url" className="input" dir="ltr" placeholder="Zoom / Google Meet" /></div>
          <div><label className="label">الفرع</label><select name="branch_id" className="select"><option value="">تلقائي من الحلقة</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="label">ملاحظات</label><textarea name="notes" className="input" rows={2} /></div>
          <div className="sm:col-span-2 flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setAddOpen(false)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} جدولة</button>
          </div>
          <p className="sm:col-span-2 text-xs text-ink-400">يتحقق النظام تلقائيًا من تعارض مواعيد المعلم والحلقة قبل الحفظ ويعرض سبب التعارض إن وجد.</p>
        </form>
      </Modal>
    </>
  );
}
