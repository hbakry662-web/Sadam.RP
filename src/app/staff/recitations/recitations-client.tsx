'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { DataTable, type Column } from '@/components/data-table';
import { useToast } from '@/components/toast';
import { Badge } from '@/components/ui';
import { AudioPlayer } from '@/components/audio';
import { fmtDateShort, SUBMISSION_STATUS } from '@/lib/utils';

type Row = Record<string, unknown>;

const STATUS_TONE: Record<string, 'green' | 'red' | 'blue' | 'gold' | 'gray'> = {
  new: 'gold', in_review: 'blue', reviewed: 'blue', retry: 'red', approved: 'green',
};

export function RecitationsClient({ role }: { role: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (status !== 'all') sp.set('status', status);
      const res = await fetch(`/api/recitations/archive?${sp}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [status, push]);
  useEffect(() => { void load(); }, [load]);

  const columns: Column<Row>[] = [
    { key: 'student_name', label: 'الطالب', render: (r) => <b>{String(r.student_name)}</b> },
    { key: 'teacher_name', label: 'المعلم', hideOnMobile: true, render: (r) => String(r.teacher_name ?? '—') },
    { key: 'halaqa_name', label: 'الحلقة', hideOnMobile: true, render: (r) => String(r.halaqa_name ?? '—') },
    { key: 'range', label: 'المقطع', render: (r) => `سورة رقم ${String(r.surah)} (الآيات ${String(r.from_ayah)}–${String(r.to_ayah)})` },
    { key: 'duration_seconds', label: 'المدة', hideOnMobile: true, render: (r) => `${Math.round(Number(r.duration_seconds ?? 0))} ث` },
    { key: 'audio', label: 'التسجيل', render: (r) => r.file_id ? <div className="w-44"><AudioPlayer src={`/api/files/${r.file_id}`} compact /></div> : <span className="text-xs text-ink-400">بدون ملف</span> },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={STATUS_TONE[String(r.status)] ?? 'gray'}>{SUBMISSION_STATUS[String(r.status)] ?? String(r.status)}</Badge> },
    { key: 'reviewed_by_name', label: 'المراجع', hideOnMobile: true, render: (r) => String(r.reviewed_by_name ?? '—') },
    { key: 'created_at', label: 'التاريخ', sortVal: (r) => String(r.created_at), render: (r) => fmtDateShort(String(r.created_at)) },
  ];

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <select className="select w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">كل الحالات</option>
          <option value="new">تسجيلات جديدة</option>
          <option value="in_review">قيد المراجعة</option>
          <option value="reviewed">تمت مراجعتها</option>
          <option value="retry">تحتاج إعادة</option>
          <option value="approved">معتمدة</option>
        </select>
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
      </div>
      <DataTable columns={columns} rows={rows} searchKeys={['student_name', 'teacher_name']} exportName="audio-archive"
        emptyTitle="الأرشيف فارغ" emptyHint="تُحفظ التسجيلات هنا بشكل دائم وفق مدة الاحتفاظ المحددة في الإعدادات" />
      <p className="mt-4 text-xs text-ink-400 leading-relaxed">
        سياسة الأرشفة: تُحفظ التسجيلات في تخزين آمن غير عام، ولا تُخدم إلا عبر نقطة وصول مصرح بها لكل مستخدم وفق صلاحياته،
        وتُحذف تلقائيًا بعد انتهاء مدة الاحتفاظ المحددة في إعدادات النظام.
      </p>
    </>
  );
}
