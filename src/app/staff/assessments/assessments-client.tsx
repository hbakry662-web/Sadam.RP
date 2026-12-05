'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, CheckCheck } from 'lucide-react';
import { Modal } from '@/components/client-ui';
import { DataTable, type Column } from '@/components/data-table';
import { useToast } from '@/components/toast';
import { Badge, Progress } from '@/components/ui';
import { fmtDateShort, ASSESS_PERIODS } from '@/lib/utils';

type Row = Record<string, unknown>;

export function AssessmentsClient({ canReview }: { canReview: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Row | null>(null);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/assessments');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);

  const openDetail = async (row: Row) => {
    setDetail(row);
  };

  const review = async (row: Row) => {
    const res = await fetch(`/api/assessments/${row.id}/review`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'reviewed' }) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); return; }
    push('success', 'تم اعتماد التقييم');
    load();
  };

  const columns: Column<Row>[] = [
    { key: 'student_name', label: 'الطالب', render: (r) => <b>{String(r.student_name)}</b> },
    { key: 'period_type', label: 'النوع', render: (r) => ASSESS_PERIODS[String(r.period_type)] ?? String(r.period_type) },
    { key: 'teacher_name', label: 'المعلم', hideOnMobile: true, render: (r) => String(r.teacher_name ?? '—') },
    { key: 'period', label: 'الفترة', hideOnMobile: true, render: (r) => `${fmtDateShort(String(r.period_start))} → ${fmtDateShort(String(r.period_end))}` },
    { key: 'overall_score', label: 'النتيجة', sortVal: (r) => Number(r.overall_score), render: (r) => (
      <div className="flex items-center gap-2 min-w-[110px]">
        <Progress value={Number(r.overall_score)} tone={Number(r.overall_score) >= 80 ? 'green' : Number(r.overall_score) >= 60 ? 'gold' : 'red'} />
        <b className="text-xs">{Math.round(Number(r.overall_score))}%</b>
      </div>
    ) },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'reviewed' ? 'green' : 'gold'}>{r.status === 'reviewed' ? 'معتمد' : 'بانتظار المراجعة'}</Badge> },
    { key: 'created_at', label: 'أُضيف', hideOnMobile: true, render: (r) => fmtDateShort(String(r.created_at)) },
  ];

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
      </div>
      <DataTable columns={columns} rows={rows} searchKeys={['student_name', 'teacher_name']} exportName="assessments"
        emptyTitle="لا توجد تقييمات دورية"
        actions={(r) => (
          <div className="flex gap-1">
            <button className="btn-outline btn-sm" onClick={() => void openDetail(r)}>تفاصيل</button>
            {canReview && r.status !== 'reviewed' && (
              <button className="btn-primary btn-sm" onClick={() => void review(r)}><CheckCheck size={13} /> اعتماد</button>
            )}
          </div>
        )} />

      <Modal open={!!detail} onClose={() => setDetail(null)} title="تفاصيل التقييم الدوري" wide>
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div><span className="text-ink-400">الطالب:</span> <b>{String(detail.student_name)}</b></div>
              <div><span className="text-ink-400">المعلم:</span> <b>{String(detail.teacher_name ?? '—')}</b></div>
              <div><span className="text-ink-400">النتيجة الإجمالية:</span> <b>{Math.round(Number(detail.overall_score))}%</b></div>
              <div><span className="text-ink-400">الفترة:</span> {fmtDateShort(String(detail.period_start))} → {fmtDateShort(String(detail.period_end))}</div>
            </div>
            {detail.strengths && <p><b className="text-ok-600">نقاط القوة:</b> {String(detail.strengths)}</p>}
            {detail.weaknesses && <p><b className="text-danger-600">نقاط الضعف:</b> {String(detail.weaknesses)}</p>}
            {detail.recommendations && <p><b>التوصيات:</b> {String(detail.recommendations)}</p>}
            {detail.next_goals && <p><b>أهداف الفترة القادمة:</b> {String(detail.next_goals)}</p>}
          </div>
        )}
      </Modal>
    </>
  );
}
