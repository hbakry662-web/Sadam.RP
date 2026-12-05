'use client';
import { useCallback, useEffect, useState } from 'react';
import { Plus, Loader2, RefreshCw, ClipboardCheck } from 'lucide-react';
import { Modal, useConfirm } from '@/components/client-ui';
import { DataTable, type Column } from '@/components/data-table';
import { useToast } from '@/components/toast';
import { Badge } from '@/components/ui';
import { fmtDateShort, EXAM_TYPES, gradeBadge } from '@/lib/utils';

type Row = Record<string, unknown>;

export function ExamsClient({ halaqat, students, canManage }: { halaqat: Array<{ id: number; name: string }>; students: Array<{ id: number; name: string }>; canManage: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [resultsFor, setResultsFor] = useState<Row | null>(null);
  const [results, setResults] = useState<Array<{ student_id: number; name: string; score: string; notes: string }>>([]);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();
  const confirm = useConfirm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/r/exams');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);

  const createExam = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch('/api/r/exams', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تم جدولة الاختبار وإشعار الطلاب');
      setAddOpen(false);
      load();
    } finally { setBusy(false); }
  };

  const openResults = async (row: Row) => {
    setResultsFor(row);
    let list: Array<{ student_id: number; name: string }> = [];
    if (row.scope === 'student' && row.student_id) {
      list = [{ student_id: Number(row.student_id), name: String(row.student_name ?? '') }];
    } else if (row.halaqa_id) {
      const res = await fetch(`/api/students?halaqa=${row.halaqa_id}&per=100`);
      const data = await res.json();
      list = (data.rows ?? []).map((r: Record<string, unknown>) => ({ student_id: Number(r.id), name: String(r.name) }));
    }
    const existing = await fetch(`/api/exams/${row.id}/results`).then((r) => r.json()).catch(() => ({ rows: [] }));
    const map = new Map<number, Record<string, unknown>>((existing.rows ?? []).map((r: Record<string, unknown>) => [Number(r.student_id), r] as [number, Record<string, unknown>]));
    setResults(list.map((s) => ({
      student_id: s.student_id,
      name: s.name,
      score: String(map.get(s.student_id)?.score ?? ''),
      notes: String(map.get(s.student_id)?.notes ?? ''),
    })));
  };

  const saveResults = async () => {
    if (!resultsFor) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/exams/${resultsFor.id}/results`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ results: results.filter((r) => r.score !== '').map((r) => ({ student_id: r.student_id, score: Number(r.score), notes: r.notes })) }),
      });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', `تم حفظ نتائج ${data.saved} طالب وإشعارهم`);
      setResultsFor(null);
      load();
    } finally { setBusy(false); }
  };

  const deleteExam = async (row: Row) => {
    if (!await confirm({ title: `حذف اختبار «${String(row.title)}»؟`, danger: true, confirmText: 'حذف' })) return;
    const res = await fetch(`/api/r/exams/${row.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); return; }
    push('success', 'تم الحذف');
    load();
  };

  const columns: Column<Row>[] = [
    { key: 'title', label: 'الاختبار', render: (r) => <b>{String(r.title)}</b> },
    { key: 'type', label: 'النوع', render: (r) => EXAM_TYPES[String(r.type)] ?? String(r.type) },
    { key: 'target', label: 'النطاق', hideOnMobile: true, render: (r) => r.scope === 'student' ? String(r.student_name ?? '') : String(r.halaqa_name ?? 'حلقة') },
    { key: 'teacher_name', label: 'المعلم', hideOnMobile: true, render: (r) => String(r.teacher_name ?? '—') },
    { key: 'exam_date', label: 'التاريخ', sortVal: (r) => String(r.exam_date), render: (r) => fmtDateShort(String(r.exam_date)) },
    { key: 'max_score', label: 'الدرجة النهائية', hideOnMobile: true },
    { key: 'results_count', label: 'النتائج', render: (r) => String(r.results_count) },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'graded' ? 'green' : r.status === 'scheduled' ? 'blue' : 'gray'}>{r.status === 'graded' ? 'تم الرصد' : r.status === 'scheduled' ? 'مجدول' : String(r.status)}</Badge> },
  ];

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
        <div className="flex-1" />
        {canManage && <button className="btn-primary btn-sm" onClick={() => setAddOpen(true)}><Plus size={14} /> اختبار جديد</button>}
      </div>
      <DataTable columns={columns} rows={rows} searchKeys={['title']} exportName="exams" emptyTitle="لا توجد اختبارات"
        actions={(r) => (
          <div className="flex gap-1">
            {canManage && <button className="btn-outline btn-sm" onClick={() => void openResults(r)}><ClipboardCheck size={13} /> النتائج</button>}
            {canManage && <button className="btn-icon !h-8 !w-8 text-danger-500" title="حذف" onClick={() => void deleteExam(r)}>✕</button>}
          </div>
        )} />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="إنشاء اختبار جديد" wide>
        <form onSubmit={createExam} className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2"><label className="label">العنوان *</label><input name="title" className="input" required placeholder="اختبار الحفظ — جزء عم" /></div>
          <div><label className="label">النوع *</label><select name="type" className="select">{Object.entries(EXAM_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <div><label className="label">النطاق *</label><select name="scope" className="select" defaultValue="halaqa"><option value="halaqa">حلقة كاملة</option><option value="student">طالب محدد</option></select></div>
          <div><label className="label">الحلقة (للنطاق الجماعي)</label><select name="halaqa_id" className="select"><option value="">—</option>{halaqat.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></div>
          <div><label className="label">الطالب (للنطاق الفردي)</label><select name="student_id" className="select"><option value="">—</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div><label className="label">التاريخ *</label><input name="exam_date" type="date" className="input" required /></div>
          <div><label className="label">الدرجة النهائية</label><input name="max_score" type="number" className="input" defaultValue="100" min="10" max="1000" /></div>
          <div className="sm:col-span-2"><label className="label">ملاحظات</label><textarea name="notes" className="input" rows={2} /></div>
          <div className="sm:col-span-2 flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setAddOpen(false)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} جدولة الاختبار</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!resultsFor} onClose={() => setResultsFor(null)} title={`رصد نتائج: ${resultsFor ? String(resultsFor.title) : ''}`} wide>
        <div className="space-y-2 max-h-[50vh] overflow-y-auto">
          {results.map((r, i) => (
            <div key={r.student_id} className="flex flex-wrap items-center gap-2 rounded-xl border border-ink-100 dark:border-ink-700 p-3">
              <span className="font-bold text-sm w-40 truncate">{r.name}</span>
              <input type="number" className="input w-24" placeholder="الدرجة" min="0" max={Number(resultsFor?.max_score ?? 100)} value={r.score}
                onChange={(e) => setResults((rs) => rs.map((x, xi) => xi === i ? { ...x, score: e.target.value } : x))} />
              <input className="input flex-1 min-w-[160px]" placeholder="ملاحظة (اختياري)" value={r.notes}
                onChange={(e) => setResults((rs) => rs.map((x, xi) => xi === i ? { ...x, notes: e.target.value } : x))} />
              {r.score !== '' && (() => { const g = gradeBadge(Number(r.score)); return <span className={`badge ${g.cls}`}>{g.label}</span>; })()}
            </div>
          ))}
          {!results.length && <p className="py-6 text-center text-sm text-ink-400">لا يوجد طلاب في نطاق هذا الاختبار</p>}
        </div>
        <div className="mt-4 flex gap-2">
          <button className="btn-outline flex-1" onClick={() => setResultsFor(null)}>إلغاء</button>
          <button className="btn-primary flex-1" onClick={() => void saveResults()} disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} حفظ وإشعار الطلاب</button>
        </div>
      </Modal>
    </>
  );
}
