'use client';
import { CrudTable, type Field } from '@/components/crud';
import { Badge } from '@/components/ui';
import { fmtDateShort, MATERIAL_TYPES } from '@/lib/utils';

type Row = Record<string, unknown>;

const FIELDS: Field[] = [
  { key: 'title', label: 'العنوان', required: true },
  { key: 'type', label: 'النوع', type: 'select', options: Object.entries(MATERIAL_TYPES).map(([v, l]) => ({ value: v, label: l })), required: true },
  { key: 'category', label: 'التصنيف' },
  { key: 'url', label: 'الرابط (للروابط والفيديو)', full: true, placeholder: 'https://...' },
  { key: 'description', label: 'الوصف', type: 'textarea' },
  { key: 'visibility', label: 'الجمهور', type: 'select', options: [
    { value: 'all', label: 'جميع الطلاب' }, { value: 'halaqa', label: 'حلقة محددة' },
  ] },
];

export function MaterialsClient({ canManage }: { canManage: boolean }) {
  return (
    <CrudTable<Row>
      resource="materials"
      rowLabel="مواد تعليمية"
      addLabel="إضافة مادة"
      searchKeys={['title', 'category']}
      exportName="materials"
      canCreate={canManage}
      fields={FIELDS}
      columns={[
        { key: 'title', label: 'العنوان', render: (r) => <b>{String(r.title)}</b> },
        { key: 'type', label: 'النوع', render: (r) => <Badge tone="blue">{MATERIAL_TYPES[String(r.type)] ?? String(r.type)}</Badge> },
        { key: 'category', label: 'التصنيف', hideOnMobile: true, render: (r) => String(r.category ?? '—') },
        { key: 'visibility', label: 'الجمهور', hideOnMobile: true, render: (r) => r.visibility === 'all' ? 'الجميع' : 'حلقة محددة' },
        { key: 'created_by_name', label: 'أضافه', hideOnMobile: true, render: (r) => String(r.created_by_name ?? '—') },
        { key: 'created_at', label: 'التاريخ', hideOnMobile: true, render: (r) => fmtDateShort(String(r.created_at)) },
      ]}
      rowActions={(r) => r.url ? (
        <a href={String(r.url)} target="_blank" className="btn-icon !h-8 !w-8" title="فتح الرابط">↗</a>
      ) : null}
    />
  );
}
