'use client';
import Link from 'next/link';
import { Avatar, Badge } from '@/components/ui';
import { CrudTable, type Field } from '@/components/crud';
import { fmtDateShort } from '@/lib/utils';

type Row = Record<string, unknown>;

const SPECIALTIES = ['تجويد', 'حفظ ومراجعة', 'قراءات', 'سماع', 'تفسير'];
export const FIELDS: Field[] = [
  { key: 'name', label: 'الاسم الكامل', required: true },
  { key: 'email', label: 'البريد الإلكتروني (حساب الدخول)', type: 'email', required: true, hint: 'عند التعديل لا يتغير البريد' },
  { key: 'phone', label: 'رقم الهاتف' },
  { key: 'specialty', label: 'التخصص', type: 'select', options: SPECIALTIES.map((s) => ({ value: s, label: s })) },
  { key: 'qualification', label: 'المؤهل العلمي', full: true },
  { key: 'bio', label: 'نبذة', type: 'textarea' },
  { key: 'salary_amount', label: 'المستحق الشهري (اختياري)', type: 'number' },
  { key: 'status', label: 'حالة الحساب', type: 'checkbox' },
];

export function TeachersClient() {
  return (
    <CrudTable<Row>
      resource="teachers"
      rowLabel="معلمين"
      addLabel="إضافة معلم"
      searchKeys={['name', 'teacher_number', 'specialty', 'email']}
      exportName="teachers"
      fields={FIELDS}
      columns={[
        {
          key: 'name', label: 'المعلم', sortVal: (r) => String(r.name),
          render: (r) => (
            <div className="flex items-center gap-2.5">
              <Avatar name={String(r.name)} size={8} />
              <div className="min-w-0">
                <Link href={`/staff/teachers/${r.id}`} className="font-bold hover:text-brand-700 truncate block">{String(r.name)}</Link>
                <span className="text-xs text-ink-400" dir="ltr">{String(r.email)}</span>
              </div>
            </div>
          ),
        },
        { key: 'teacher_number', label: 'رقم المعلم', hideOnMobile: true, render: (r) => <span className="font-mono text-xs" dir="ltr">{String(r.teacher_number)}</span> },
        { key: 'specialty', label: 'التخصص', hideOnMobile: true },
        { key: 'qualification', label: 'المؤهل', hideOnMobile: true },
        { key: 'branch_name', label: 'الفرع', hideOnMobile: true, render: (r) => String(r.branch_name ?? '—') },
        { key: 'halaqa_count', label: 'الحلقات' },
        { key: 'student_count', label: 'الطلاب' },
        { key: 'join_date', label: 'الانضمام', hideOnMobile: true, render: (r) => fmtDateShort(String(r.join_date ?? '')) },
        { key: 'user_status', label: 'الحالة', render: (r) => <Badge tone={r.user_status === 'active' ? 'green' : 'red'}>{r.user_status === 'active' ? 'نشط' : 'موقوف'}</Badge> },
      ]}
    />
  );
}
