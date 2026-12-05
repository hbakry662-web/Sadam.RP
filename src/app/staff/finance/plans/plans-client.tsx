'use client';
import { CrudTable, type Field } from '@/components/crud';
import { Badge } from '@/components/ui';
import { fmtMoney, SUB_PERIODS } from '@/lib/utils';

type Row = Record<string, unknown>;

const FIELDS: Field[] = [
  { key: 'name', label: 'اسم الباقة', required: true },
  { key: 'period', label: 'المدة', type: 'select', options: Object.entries(SUB_PERIODS).map(([v, l]) => ({ value: v, label: l })), required: true },
  { key: 'price', label: 'السعر', type: 'number', required: true },
  { key: 'description', label: 'الوصف', type: 'textarea' },
  { key: 'status', label: 'الحالة', type: 'checkbox' },
];

export function PlansClient() {
  return (
    <CrudTable<Row>
      resource="subscription_plans"
      rowLabel="باقات"
      addLabel="باقة جديدة"
      searchKeys={['name']}
      exportName="plans"
      fields={FIELDS}
      columns={[
        { key: 'name', label: 'الباقة', render: (r) => <b>{String(r.name)}</b> },
        { key: 'period', label: 'المدة', render: (r) => SUB_PERIODS[String(r.period)] ?? String(r.period) },
        { key: 'price', label: 'السعر', render: (r) => fmtMoney(Number(r.price)) },
        { key: 'description', label: 'الوصف', hideOnMobile: true, render: (r) => String(r.description ?? '—') },
        { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'active' ? 'green' : 'gray'}>{r.status === 'active' ? 'مفعّلة' : 'معطّلة'}</Badge> },
      ]}
    />
  );
}
