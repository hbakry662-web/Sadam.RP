'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { DataTable, type Column } from '@/components/data-table';
import { useToast } from '@/components/toast';
import { Badge, Progress } from '@/components/ui';
import { fmtDateShort } from '@/lib/utils';

type Row = Record<string, unknown>;

export function AssignmentsView() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/r/assignments');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);

  const columns: Column<Row>[] = [
    { key: 'title', label: 'الواجب', render: (r) => <b>{String(r.title)}</b> },
    { key: 'teacher_name', label: 'المعلم', hideOnMobile: true, render: (r) => String(r.teacher_name ?? '—') },
    { key: 'halaqa_name', label: 'الحلقة', hideOnMobile: true, render: (r) => String(r.halaqa_name ?? '—') },
    { key: 'due_date', label: 'التسليم', hideOnMobile: true, render: (r) => r.due_date ? fmtDateShort(String(r.due_date)) : '—' },
    { key: 'progress', label: 'التسليم', render: (r) => {
      const t = Number(r.targets_count ?? 0), s = Number(r.submissions_count ?? 0);
      return <div className="flex items-center gap-2 min-w-[120px]"><Progress value={t ? (s / t) * 100 : 0} /><span className="text-xs">{s}/{t}</span></div>;
    } },
    { key: 'graded_count', label: 'المصحح', render: (r) => String(r.graded_count) },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'active' ? 'green' : 'gray'}>{r.status === 'active' ? 'نشط' : 'مؤرشف'}</Badge> },
  ];

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
      </div>
      <DataTable columns={columns} rows={rows} searchKeys={['title']} exportName="assignments" emptyTitle="لا توجد واجبات" />
    </>
  );
}
