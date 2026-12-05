'use client';
import { CrudTable, type Field } from '@/components/crud';
import { Badge } from '@/components/ui';
import { fmtDateShort, fmtMoney, EXPENSE_CATEGORIES } from '@/lib/utils';

type Row = Record<string, unknown>;

const FIELDS: Field[] = [
  { key: 'description', label: 'الوصف', required: true, full: true },
  { key: 'category', label: 'التصنيف', type: 'select', options: Object.entries(EXPENSE_CATEGORIES).map(([v, l]) => ({ value: v, label: l })), required: true },
  { key: 'amount', label: 'المبلغ', type: 'number', required: true },
  { key: 'branch_id', label: 'الفرع', type: 'select' },
  { key: 'spent_at', label: 'تاريخ الصرف', type: 'date' },
  { key: 'notes', label: 'ملاحظات', type: 'textarea' },
];

export function ExpensesClient({ branches }: { branches: Array<{ id: number; name: string }> }) {
  return (
    <CrudTable<Row>
      resource="expenses"
      rowLabel="مصروفات"
      addLabel="تسجيل مصروف"
      searchKeys={['description', 'category']}
      exportName="expenses"
      fields={FIELDS.map((f) => f.key === 'branch_id' ? { ...f, options: branches.map((b) => ({ value: b.id, label: b.name })) } : f)}
      columns={[
        { key: 'description', label: 'الوصف', render: (r) => <b>{String(r.description)}</b> },
        { key: 'category', label: 'التصنيف', render: (r) => <Badge tone="blue">{EXPENSE_CATEGORIES[String(r.category)] ?? String(r.category)}</Badge> },
        { key: 'amount', label: 'المبلغ', render: (r) => fmtMoney(Number(r.amount)) },
        { key: 'branch_name', label: 'الفرع', hideOnMobile: true, render: (r) => String(r.branch_name ?? '—') },
        { key: 'spent_at', label: 'التاريخ', render: (r) => fmtDateShort(String(r.spent_at)) },
        { key: 'recorded_by_name', label: 'سجّلها', hideOnMobile: true, render: (r) => String(r.recorded_by_name ?? '—') },
      ]}
    />
  );
}
