'use client';
import { CrudTable, type Field } from '@/components/crud';
import { Badge } from '@/components/ui';
import { fmtDateShort } from '@/lib/utils';

type Row = Record<string, unknown>;

const FIELDS: Field[] = [
  { key: 'name', label: 'اسم الفرع', required: true },
  { key: 'code', label: 'رمز الفرع', placeholder: 'تلقائي إن تُرك فارغًا' },
  { key: 'address', label: 'العنوان', full: true },
  { key: 'phone', label: 'هاتف التواصل' },
  { key: 'email', label: 'البريد الإلكتروني', type: 'email' },
  { key: 'status', label: 'حالة الفرع', type: 'checkbox' },
];

export function BranchesClient({ canManage }: { canManage: boolean }) {
  return (
    <CrudTable<Row>
      resource="branches"
      rowLabel="فروع"
      addLabel="إضافة فرع"
      searchKeys={['name', 'code']}
      exportName="branches"
      canCreate={canManage}
      fields={FIELDS}
      columns={[
        { key: 'name', label: 'الفرع', render: (r) => <b>{String(r.name)}</b> },
        { key: 'code', label: 'الرمز', render: (r) => <span className="font-mono text-xs" dir="ltr">{String(r.code)}</span> },
        { key: 'address', label: 'العنوان', hideOnMobile: true, render: (r) => String(r.address ?? '—') },
        { key: 'phone', label: 'الهاتف', hideOnMobile: true, render: (r) => <span dir="ltr">{String(r.phone ?? '—')}</span> },
        { key: 'students_count', label: 'الطلاب' },
        { key: 'teachers_count', label: 'المعلمون', hideOnMobile: true },
        { key: 'halaqat_count', label: 'الحلقات', hideOnMobile: true },
        { key: 'created_at', label: 'الإنشاء', hideOnMobile: true, render: (r) => fmtDateShort(String(r.created_at)) },
        { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'active' ? 'green' : 'gray'}>{r.status === 'active' ? 'نشط' : 'موقوف'}</Badge> },
      ]}
    />
  );
}
