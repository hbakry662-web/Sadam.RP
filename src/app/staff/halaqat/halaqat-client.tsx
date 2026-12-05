'use client';
import Link from 'next/link';
import { Badge } from '@/components/ui';
import { CrudTable, type Field } from '@/components/crud';
import { WEEKDAYS_AR, HALAQA_TYPES, fmtTime } from '@/lib/utils';

type Row = Record<string, unknown>;

export function HalaqatClient({ branches, teachers, levels }: {
  branches: Array<{ id: number; name: string }>; teachers: Array<{ id: number; name: string }>; levels: Array<{ id: number; name: string }>;
}) {
  const fields: Field[] = [
    { key: 'name', label: 'اسم الحلقة', required: true },
    { key: 'code', label: 'رمز الحلقة', placeholder: 'تلقائي إن تُرك فارغًا' },
    { key: 'branch_id', label: 'الفرع', type: 'select', options: branches.map((b) => ({ value: b.id, label: b.name })) },
    { key: 'teacher_id', label: 'المعلم المسؤول', type: 'select', options: teachers.map((t) => ({ value: t.id, label: t.name })) },
    { key: 'level_id', label: 'المستوى التعليمي', type: 'select', options: levels.map((l) => ({ value: l.id, label: l.name })) },
    { key: 'type', label: 'نوع الحلقة', type: 'select', options: Object.entries(HALAQA_TYPES).map(([v, l]) => ({ value: v, label: l })) },
    { key: 'capacity', label: 'السعة (عدد الطلاب)', type: 'number' },
    { key: 'meeting_days', label: 'أيام الدراسة', type: 'select', hint: 'تُعدَّل لاحقًا من صفحة الحلقة',
      options: [
        { value: '[6,0,2]', label: 'السبت، الاثنين، الأربعاء' },
        { value: '[0,2,4]', label: 'الأحد، الثلاثاء، الخميس' },
        { value: '[1,3,5]', label: 'الإثنين، الأربعاء، الجمعة' },
        { value: '[0,1,2,3,4]', label: 'أيام العمل (الأحد-الخميس)' },
        { value: '[6]', label: 'السبت فقط' },
      ] },
    { key: 'start_time', label: 'بداية الحصة', type: 'time' },
    { key: 'end_time', label: 'نهاية الحصة', type: 'time' },
    { key: 'plan_summary', label: 'الخطة التعليمية', type: 'textarea' },
  ];

  return (
    <CrudTable<Row>
      resource="halaqat"
      rowLabel="حلقات"
      addLabel="إنشاء حلقة"
      searchKeys={['name', 'code', 'teacher_name']}
      exportName="halaqat"
      fields={fields}
      rowActions={(row) => (
        <Link href={`/staff/halaqat/${row.id}`} className="btn-icon !h-8 !w-8" title="صفحة الحلقة">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
        </Link>
      )}
      columns={[
        {
          key: 'name', label: 'الحلقة', sortVal: (r) => String(r.name),
          render: (r) => (
            <Link href={`/staff/halaqat/${r.id}`} className="font-bold hover:text-brand-700">{String(r.name)}</Link>
          ),
        },
        { key: 'code', label: 'الرمز', render: (r) => <span className="font-mono text-xs" dir="ltr">{String(r.code)}</span> },
        { key: 'teacher_name', label: 'المعلم', render: (r) => r.teacher_name ? String(r.teacher_name) : <Badge tone="red">بلا معلم</Badge> },
        { key: 'branch_name', label: 'الفرع', hideOnMobile: true },
        { key: 'type', label: 'النوع', hideOnMobile: true, render: (r) => HALAQA_TYPES[String(r.type)] ?? String(r.type) },
        { key: 'student_count', label: 'الطلاب', render: (r) => {
          const cnt = Number(r.student_count), cap = Number(r.capacity);
          return <span className={cnt > cap ? 'text-danger-600 font-bold' : ''}>{cnt} / {cap}</span>;
        } },
        { key: 'days', label: 'المواعيد', hideOnMobile: true, render: (r) => {
          try {
            const days = JSON.parse(String(r.meeting_days)) as number[];
            return <span className="text-xs">{days.map((d) => WEEKDAYS_AR[d]).join('، ')}<br /><span dir="ltr">{fmtTime(String(r.start_time))}-{fmtTime(String(r.end_time))}</span></span>;
          } catch { return '—'; }
        } },
        { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'active' ? 'green' : 'gray'}>{r.status === 'active' ? 'نشطة' : 'مؤرشفة'}</Badge> },
      ]}
    />
  );
}
