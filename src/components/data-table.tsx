'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Search, Download, Inbox } from 'lucide-react';
import { EmptyState } from './ui';
import { useToast } from './toast';

export type Column<T> = {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
  sortVal?: (row: T) => string | number;
  className?: string;
  hideOnMobile?: boolean;
};

type Props<T extends Record<string, unknown>> = {
  columns: Column<T>[];
  rows: T[];
  searchKeys?: string[];
  pageSize?: number;
  actions?: (row: T) => ReactNode;
  emptyTitle?: string;
  emptyHint?: string;
  exportName?: string;
  toolbar?: ReactNode;
};

export function DataTable<T extends Record<string, unknown>>({ columns, rows, searchKeys, pageSize = 15, actions, emptyTitle = 'لا توجد بيانات', emptyHint, exportName, toolbar }: Props<T>) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(1);
  const { push } = useToast();

  const filtered = useMemo(() => {
    let out = rows;
    if (q && searchKeys?.length) {
      const needle = q.trim().toLowerCase();
      out = out.filter((r) => searchKeys.some((k) => String(r[k] ?? '').toLowerCase().includes(needle)));
    }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.sortVal) {
        out = [...out].sort((a, b) => {
          const va = col.sortVal!(a), vb = col.sortVal!(b);
          return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
        });
      }
    }
    return out;
  }, [rows, q, sort, columns, searchKeys]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const cur = Math.min(page, totalPages);
  const pageRows = filtered.slice((cur - 1) * pageSize, cur * pageSize);

  const exportCsv = () => {
    const headers = columns.map((c) => c.label);
    const body = filtered.map((r) => columns.map((c) => {
      const v = c.render ? undefined : r[c.key];
      return String(v ?? '');
    }));
    const csv = '\uFEFF' + headers.join(',') + '\n' + body.map((r) => r.map((v) => /["\n,]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `${exportName ?? 'export'}.csv`; a.click();
    URL.revokeObjectURL(url);
    push('success', 'تم تصدير البيانات بصيغة CSV');
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4 no-print">
        {searchKeys?.length ? (
          <div className="relative flex-1 min-w-[220px]">
            <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="بحث..." className="input ps-9" />
          </div>
        ) : <div className="flex-1" />}
        {toolbar}
        {exportName && (
          <button className="btn-outline btn-sm" onClick={exportCsv} title="تصدير Excel/CSV"><Download size={14} /> تصدير</button>
        )}
      </div>
      {pageRows.length === 0 ? (
        <EmptyState icon={<Inbox size={24} />} title={emptyTitle} hint={emptyHint ?? q ? 'جرّب تعديل البحث أو الفلاتر.' : undefined} />
      ) : (
        <>
          <div className="overflow-x-auto -mx-5 md:-mx-6">
            <div className="inline-block min-w-full px-5 md:px-6">
              <table className="min-w-full">
                <thead>
                  <tr>
                    {columns.map((c) => (
                      <th key={c.key} className={`th ${c.hideOnMobile ? 'hidden md:table-cell' : ''} ${c.className ?? ''}`}>
                        {c.sortVal ? (
                          <button className="inline-flex items-center gap-1 hover:text-ink-800 dark:hover:text-ink-100" onClick={() => setSort((s) => s?.key === c.key ? { key: c.key, dir: s.dir === 1 ? -1 : 1 } : { key: c.key, dir: 1 })}>
                            {c.label}
                            {sort?.key === c.key && (sort.dir === 1 ? <ChevronUp size={13} /> : <ChevronDown size={13} />)}
                          </button>
                        ) : c.label}
                      </th>
                    ))}
                    {actions && <th className="th no-print">إجراءات</th>}
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row, i) => (
                    <tr key={String(row.id ?? i)} className="table-row">
                      {columns.map((c) => (
                        <td key={c.key} className={`td ${c.hideOnMobile ? 'hidden md:table-cell' : ''} ${c.className ?? ''}`}>
                          {c.render ? c.render(row) : String(row[c.key] ?? '—')}
                        </td>
                      ))}
                      {actions && <td className="td no-print"><div className="flex items-center gap-1">{actions(row)}</div></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between no-print">
              <span className="text-xs text-ink-400">صفحة {cur} من {totalPages} — إجمالي {filtered.length}</span>
              <div className="flex gap-1">
                <button className="btn-outline btn-sm" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>السابق</button>
                <button className="btn-outline btn-sm" disabled={cur >= totalPages} onClick={() => setPage(cur + 1)}>التالي</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
