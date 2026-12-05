'use client';
import { useCallback, useEffect, useState } from 'react';
import { Pencil, Trash2, Plus, Loader2 } from 'lucide-react';
import { Modal, useConfirm } from './client-ui';
import { useToast } from './toast';
import { DataTable, type Column } from './data-table';

export type Field = {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'email' | 'date' | 'time' | 'textarea' | 'select' | 'password' | 'checkbox';
  options?: Array<{ value: string | number; label: string }>;
  required?: boolean;
  full?: boolean;
  placeholder?: string;
  hint?: string;
  min?: number;
  max?: number;
};

export function useResource<T extends Record<string, unknown>>(path: string, autoLoad = true) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(autoLoad);
  const { push } = useToast();
  const confirm = useConfirm();

  const reload = useCallback(async () => {
    try {
      const res = await fetch(`/api/r/${path}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'فشل تحميل البيانات');
    } finally { setLoading(false); }
  }, [path, push]);

  useEffect(() => { if (autoLoad) void reload(); }, [reload, autoLoad]);

  const create = useCallback(async (body: Record<string, unknown>) => {
    const res = await fetch(`/api/r/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error || 'فشل الإضافة'); return false; }
    push('success', 'تمت الإضافة بنجاح');
    void reload();
    return true;
  }, [path, push, reload]);

  const update = useCallback(async (id: number | string, body: Record<string, unknown>) => {
    const res = await fetch(`/api/r/${path}/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error || 'فشل التعديل'); return false; }
    push('success', 'تم التعديل بنجاح');
    void reload();
    return true;
  }, [path, push, reload]);

  const remove = useCallback(async (id: number | string, label?: string) => {
    if (!await confirm({ title: `حذف ${label ?? 'السجل'}؟`, message: 'سيتم أرشفة أو إيقاف السجل وفق سياسة النظام، وتسجيل العملية في سجل التدقيق.', danger: true, confirmText: 'حذف' })) return false;
    const res = await fetch(`/api/r/${path}/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) { push('error', data.error || 'فشل الحذف'); return false; }
    push('success', 'تم بنجاح');
    void reload();
    return true;
  }, [path, push, reload, confirm]);

  return { rows, loading, reload, create, update, remove };
}

export function FormModal({ open, onClose, title, fields, initial, onSubmit, wide }: {
  open: boolean; onClose: () => void; title: string; fields: Field[];
  initial?: Record<string, unknown> | null;
  onSubmit: (body: Record<string, unknown>) => Promise<boolean>;
  wide?: boolean;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      const v: Record<string, string> = {};
      for (const f of fields) v[f.key] = initial ? String(initial[f.key] ?? '') : '';
      setValues(v);
    }
  }, [open, initial, fields]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const body: Record<string, unknown> = {};
    for (const f of fields) {
      const raw = values[f.key] ?? '';
      if (f.type === 'number') body[f.key] = raw === '' ? null : Number(raw);
      else if (f.type === 'checkbox') body[f.key] = values[f.key] === '1';
      else body[f.key] = raw;
    }
    const ok = await onSubmit(body);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={title} wide={wide}>
      <form onSubmit={submit} className="space-y-4">
        <div className={`grid ${wide ? 'sm:grid-cols-2' : ''} gap-4`}>
          {fields.map((f) => (
            <div key={f.key} className={f.full || f.type === 'textarea' ? 'sm:col-span-2' : ''}>
              <label className="label">{f.label}{f.required && ' *'}</label>
              {f.type === 'textarea' ? (
                <textarea className="input" rows={3} value={values[f.key] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} placeholder={f.placeholder} />
              ) : f.type === 'select' ? (
                <select className="select" value={values[f.key] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}>
                  <option value="">— اختر —</option>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.type === 'checkbox' ? (
                <select className="select" value={values[f.key] ?? '1'} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}>
                  <option value="1">مفعّل</option><option value="0">معطّل</option>
                </select>
              ) : (
                <input className="input" type={f.type ?? 'text'} dir={['email', 'password'].includes(f.type ?? '') ? 'ltr' : undefined}
                  min={f.min} max={f.max} required={f.required} placeholder={f.placeholder}
                  value={values[f.key] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
              )}
              {f.hint && <p className="mt-1 text-[11px] text-ink-400">{f.hint}</p>}
            </div>
          ))}
        </div>
        <div className="flex gap-2 pt-2">
          <button type="button" className="btn-outline flex-1" onClick={onClose}>إلغاء</button>
          <button type="submit" className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} حفظ</button>
        </div>
      </form>
    </Modal>
  );
}

/** جدول CRUD كامل: بحث + ترتيب + صفحات + إضافة/تعديل/حذف */
export function CrudTable<T extends Record<string, unknown>>({ resource, columns, fields, addLabel, rowLabel, searchKeys, exportName, rowActions, extraAdd, canCreate = true }: {
  resource: string;
  columns: Column<T>[];
  fields: Field[];
  addLabel: string;
  rowLabel: string;
  searchKeys?: string[];
  exportName?: string;
  /** إجراءات إضافية لكل صف (بجانب تعديل/حذف) */
  rowActions?: (row: T, helpers: { edit: () => void }) => React.ReactNode;
  extraAdd?: React.ReactNode;
  canCreate?: boolean;
}) {
  const { rows, loading, create, update, remove } = useResource<T>(resource);
  const [editing, setEditing] = useState<T | null>(null);
  const [adding, setAdding] = useState(false);
  const [checkedInitial, setCheckedInitial] = useState(false);

  useEffect(() => {
    if (!checkedInitial) {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('add')) setAdding(true);
      setCheckedInitial(true);
    }
  }, [checkedInitial]);

  const allColumns: Column<T>[] = [
    ...columns,
    ...(canCreate ? [{
      key: '_actions',
      label: 'إجراءات',
      render: (row: T) => (
        <div className="flex items-center gap-1">
          {rowActions?.(row, { edit: () => setEditing(row) })}
          <button className="btn-icon !h-8 !w-8" title="تعديل" onClick={() => setEditing(row)}><Pencil size={14} /></button>
          <button className="btn-icon !h-8 !w-8 text-danger-500 hover:text-danger-600" title="حذف/إيقاف" onClick={() => void remove(Number(row.id), String(row.name ?? rowLabel))}><Trash2 size={14} /></button>
        </div>
      ),
    } as Column<T>] : []),
  ];

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <DataTable
        columns={allColumns}
        rows={rows}
        searchKeys={searchKeys}
        exportName={exportName ?? resource}
        emptyTitle={`لا توجد ${rowLabel}`}
        emptyHint={`استخدم زر «${addLabel}» للإضافة`}
        toolbar={
          canCreate ? <button className="btn-primary btn-sm" onClick={() => setAdding(true)}><Plus size={14} /> {addLabel}</button> : extraAdd
        }
      />
      <FormModal open={adding} onClose={() => setAdding(false)} title={addLabel} fields={fields} onSubmit={async (body) => create(body)} wide />
      <FormModal open={!!editing} onClose={() => setEditing(null)} title={`تعديل: ${String(editing?.name ?? rowLabel)}`} fields={fields} initial={editing} onSubmit={async (body) => update(Number(editing!.id), body)} wide />
    </>
  );
}
