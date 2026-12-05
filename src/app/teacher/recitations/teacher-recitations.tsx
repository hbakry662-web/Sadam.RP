'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, CheckCircle2, RotateCcw, History } from 'lucide-react';
import { Modal, Tabs, Tab } from '@/components/client-ui';
import { DataTable, type Column } from '@/components/data-table';
import { useToast } from '@/components/toast';
import { Badge, EmptyState } from '@/components/ui';
import { AudioPlayer } from '@/components/audio';
import { fmtDateShort, SUBMISSION_STATUS, surahLabelSafe } from '@/lib/recitation-utils';

type Row = Record<string, unknown>;

const STATUS_TONE: Record<string, 'green' | 'red' | 'blue' | 'gold' | 'gray'> = {
  new: 'gold', in_review: 'blue', reviewed: 'blue', retry: 'red', approved: 'green',
};

const CRITERIA = [
  { key: 'memorization_correctness', label: 'صحة الحفظ' },
  { key: 'tajweed_rules', label: 'أحكام التجويد' },
  { key: 'articulation', label: 'مخارج الحروف' },
  { key: 'fluency', label: 'الطلاقة' },
  { key: 'waqf', label: 'الوقف والابتداء' },
  { key: 'mastery', label: 'مستوى الإتقان العام' },
];

export function TeacherRecitations({ teacherId }: { teacherId: number }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState<Row | null>(null);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [mistakes, setMistakes] = useState('');
  const [notes, setNotes] = useState('');
  const [compareFor, setCompareFor] = useState<Row | null>(null);
  const [compareRows, setCompareRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/recitations/archive');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);

  const openReview = (row: Row) => {
    setReviewing(row);
    setScores({});
    setMistakes('');
    setNotes('');
  };

  const openCompare = async (row: Row) => {
    setCompareFor(row);
    const res = await fetch(`/api/recitations/archive?student=${row.student_id}`);
    const data = await res.json();
    setCompareRows((data.rows ?? []).filter((r: Row) => Number(r.surah) === Number(row.surah)));
  };

  const pending = rows.filter((r) => r.status === 'new' || r.status === 'in_review');
  const listCols: Column<Row>[] = [
    { key: 'student_name', label: 'الطالب', render: (r) => <b>{String(r.student_name)}</b> },
    { key: 'range', label: 'المقطع', render: (r) => surahLabelSafe(Number(r.surah)) + ` (آيات ${String(r.from_ayah)}–${String(r.to_ayah)})` },
    { key: 'audio', label: 'التسجيل', render: (r) => r.file_id ? <div className="w-48"><AudioPlayer src={`/api/files/${r.file_id}`} compact /></div> : <span className="text-xs text-ink-400">بدون ملف</span> },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={STATUS_TONE[String(r.status)] ?? 'gray'}>{SUBMISSION_STATUS[String(r.status)]}</Badge> },
    { key: 'created_at', label: 'التاريخ', sortVal: (r) => String(r.created_at), render: (r) => fmtDateShort(String(r.created_at)) },
  ];

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <Tabs tabs={[{ key: 'pending', label: `بحاجة إلى مراجعة (${pending.length})` }, { key: 'all', label: `أرشيف طلابي (${rows.length})` }]}>
        <Tab tabKey="pending">
          {pending.length ? (
            <div className="space-y-4">
              {pending.map((r) => (
                <div key={String(r.id)} className="rounded-2xl border border-ink-100 dark:border-ink-700 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div>
                      <b>{String(r.student_name)}</b>
                      <span className="text-sm text-ink-400"> — {surahLabelSafe(Number(r.surah))} (آيات {String(r.from_ayah)}–{String(r.to_ayah)}) • {fmtDateShort(String(r.created_at))}</span>
                    </div>
                    <div className="flex gap-2">
                      {r.file_id && <button className="btn-primary btn-sm" onClick={() => void openReview(r)}>تقييم التسميع</button>}
                      <button className="btn-outline btn-sm" onClick={() => void openCompare(r)}><History size={14} /> مقارنة</button>
                    </div>
                  </div>
                  {r.file_id ? <AudioPlayer src={`/api/files/${r.file_id}`} /> : <p className="text-sm text-ink-400">بيانات تجريبية بدون ملف صوتي</p>}
                </div>
              ))}
            </div>
          ) : <EmptyState title="لا توجد تسجيلات بحاجة للمراجعة" hint="ستظهر هنا التسجيلات الجديدة فور إرسال الطلاب لها" />}
        </Tab>
        <Tab tabKey="all">
          <DataTable columns={listCols} rows={rows} searchKeys={['student_name']} exportName="teacher-recitations"
            emptyTitle="لا توجد تسجيلات"
            actions={(r) => (
              <button className="btn-outline btn-sm" onClick={() => void openCompare(r)}><History size={13} /> مقارنة</button>
            )} />
        </Tab>
      </Tabs>

      {/* نافذة التقييم */}
      <Modal open={!!reviewing} onClose={() => setReviewing(null)} title={`تقييم تسميع — ${reviewing ? String(reviewing.student_name) : ''}`} wide>
        <div className="space-y-4">
          {reviewing?.file_id && <AudioPlayer src={`/api/files/${reviewing.file_id}`} />}
          <div className="grid sm:grid-cols-2 gap-3">
            {CRITERIA.map((c) => (
              <div key={c.key}>
                <label className="label">{c.label} (0-5)</label>
                <input type="number" min="0" max="5" step="1" className="input" value={scores[c.key] ?? ''}
                  onChange={(e) => setScores((s) => ({ ...s, [c.key]: e.target.value }))} />
              </div>
            ))}
          </div>
          <div>
            <label className="label">الأخطاء المكتشفة</label>
            <input className="input" placeholder="مثال: خطأ في مد «قُل هو» — آية 1" value={mistakes} onChange={(e) => setMistakes(e.target.value)} />
          </div>
          <div>
            <label className="label">ملاحظات وتصحيحات للطالب</label>
            <textarea className="input" rows={3} placeholder="اكتب ملاحظاتك وارشاداتك..." value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary flex-1" disabled={busy} onClick={() => void submitWithExtras('approved')}>{busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} قبول واعتماد</button>
            <button className="btn-outline flex-1" disabled={busy} onClick={() => void submitWithExtras('reviewed')}>حفظ كمُراجع</button>
            <button className="btn-danger flex-1" disabled={busy} onClick={() => void submitWithExtras('retry')}><RotateCcw size={15} /> طلب إعادة المحاولة</button>
          </div>
        </div>
      </Modal>

      {/* مقارنة التسجيلات */}
      <Modal open={!!compareFor} onClose={() => setCompareFor(null)} title={`مقارنة تسجيلات الطالب — ${compareFor ? String(compareFor.student_name) : ''}`} wide>
        <p className="text-sm text-ink-500 mb-3">تشغيل تسجيلين معًا لمتابعة التطور في الحفظ والطلاقة والتجويد:</p>
        <div className="space-y-3 max-h-[55vh] overflow-y-auto">
          {compareRows.map((r, i) => (
            <div key={String(r.id)} className={`rounded-xl border p-4 ${Number(r.id) === Number(compareFor?.id) ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-900/20' : 'border-ink-100 dark:border-ink-700'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-sm">
                <b>{i + 1}. {surahLabelSafe(Number(r.surah))} (آيات {String(r.from_ayah)}–{String(r.to_ayah)})</b>
                <span className="text-xs text-ink-400">{fmtDateShort(String(r.created_at))} • <Badge tone={STATUS_TONE[String(r.status)] ?? 'gray'}>{SUBMISSION_STATUS[String(r.status)]}</Badge></span>
              </div>
              {r.file_id ? <AudioPlayer src={`/api/files/${r.file_id}`} /> : <span className="text-xs text-ink-400">بدون ملف</span>}
              {r.mistakes && <p className="text-xs text-danger-600 mt-1">الأخطاء: {String(r.mistakes)}</p>}
            </div>
          ))}
          {!compareRows.length && <EmptyState title="لا توجد تسجيلات سابقة لنفس السورة" />}
        </div>
      </Modal>
    </>
  );

  async function submitWithExtras(status: 'reviewed' | 'approved' | 'retry') {
    if (!reviewing) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/recitations/${reviewing.id}/review`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, mistakes, notes, ...Object.fromEntries(Object.entries(scores).filter(([k]) => !k.startsWith('__')).map(([k, v]) => [k, v ? Number(v) : null])) }),
      });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', status === 'retry' ? 'تم طلب إعادة المحاولة وأُشعر الطالب' : 'تم حفظ التقييم وإشعار الطالب');
      setReviewing(null);
      load();
    } finally { setBusy(false); }
  }
}
