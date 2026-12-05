'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, Plus, Loader2, UserX, RefreshCw } from 'lucide-react';
import { DataTable, type Column } from '@/components/data-table';
import { Modal, useConfirm } from '@/components/client-ui';
import { useToast } from '@/components/toast';
import { Avatar, Badge } from '@/components/ui';
import { fmtDateShort, SUB_PERIODS } from '@/lib/utils';

type Row = {
  id: number; name: string; student_number: string; email: string; phone: string | null;
  branch_name: string | null; level_name: string | null; halaqa_name: string | null; teacher_name: string | null;
  join_date: string; status: string; user_status: string; sub_status: string | null; sub_end: string | null; gender: string;
};

const STATUS_BADGE: Record<string, { label: string; tone: 'green' | 'red' | 'gray' }> = {
  active: { label: 'نشط', tone: 'green' }, suspended: { label: 'موقوف', tone: 'red' },
};

export function StudentsClient({ branches, levels, halaqat, teachers }: {
  branches: Array<{ id: number; name: string }>; levels: Array<{ id: number; name: string }>;
  halaqat: Array<{ id: number; name: string }>; teachers: Array<{ id: number; name: string }>;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ q: '', branch: 'all', level: 'all', halaqa: 'all', teacher: 'all', status: 'all', sub: 'all' });
  const [addOpen, setAddOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkedAdd, setCheckedAdd] = useState(false);
  const { push } = useToast();
  const confirm = useConfirm();

  const load = useCallback(async () => {
    setLoading(true);
    const sp = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== 'all' && v !== '').map(([k, v]) => [k, v]));
    sp.set('per', '100');
    try {
      const res = await fetch(`/api/students?${sp}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
      setTotal(data.total ?? 0);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [filters, push]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!checkedAdd) {
      if (new URLSearchParams(window.location.search).get('add')) setAddOpen(true);
      setCheckedAdd(true);
    }
  }, [checkedAdd]);

  const toggleStatus = async (row: Row) => {
    const suspending = row.status === 'active';
    if (suspending && !await confirm({ title: `إيقاف حساب ${row.name}؟`, message: 'لن يستطيع الطالب الدخول حتى إعادة التفعيل، وتسجل العملية في سجل التدقيق.', danger: true, confirmText: 'إيقاف الحساب' })) return;
    const res = await fetch(`/api/students/${row.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: suspending ? 'suspended' : 'active' }) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error || 'فشل'); return; }
    push('success', suspending ? 'تم إيقاف الحساب' : 'تم إعادة تفعيل الحساب');
    load();
  };

  const submitAdd = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch('/api/students', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', `تم إنشاء الطالب ${data.student_number} — كلمة مرور مؤقتة: ${data.temp_password}`);
      setAddOpen(false);
      load();
    } finally { setBusy(false); }
  };

  const columns: Column<Row>[] = [
    {
      key: 'name', label: 'الطالب', sortVal: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={r.name} size={8} />
          <div className="min-w-0">
            <Link href={`/staff/students/${r.id}`} className="font-bold text-ink-900 dark:text-ink-50 hover:text-brand-700 truncate block">{r.name}</Link>
            <span className="text-xs text-ink-400" dir="ltr">{r.email}</span>
          </div>
        </div>
      ),
    },
    { key: 'student_number', label: 'رقم الطالب', hideOnMobile: true, render: (r) => <span className="font-mono text-xs" dir="ltr">{r.student_number}</span> },
    { key: 'phone', label: 'الهاتف', hideOnMobile: true, render: (r) => <span dir="ltr">{r.phone ?? '—'}</span> },
    { key: 'branch_name', label: 'الفرع', hideOnMobile: true, render: (r) => r.branch_name ?? '—' },
    { key: 'level_name', label: 'المستوى', hideOnMobile: true },
    { key: 'halaqa_name', label: 'الحلقة', hideOnMobile: true, render: (r) => r.halaqa_name ?? '—' },
    { key: 'teacher_name', label: 'المعلم', hideOnMobile: true, render: (r) => r.teacher_name ?? '—' },
    { key: 'join_date', label: 'التسجيل', hideOnMobile: true, render: (r) => fmtDateShort(r.join_date) },
    {
      key: 'status', label: 'الحالة', sortVal: (r) => r.status,
      render: (r) => {
        const s = STATUS_BADGE[r.status] ?? STATUS_BADGE.suspended;
        return <Badge tone={s.tone}>{s.label}</Badge>;
      },
    },
    {
      key: 'sub_status', label: 'الاشتراك', hideOnMobile: true,
      render: (r) => r.sub_status === 'active' ? <Badge tone="green">نشط حتى {fmtDateShort(r.sub_end)}</Badge>
        : r.sub_status ? <Badge tone="red">منتهي</Badge> : <Badge tone="gray">بلا اشتراك</Badge>,
    },
  ];

  const sel = (key: keyof typeof filters, options: Array<{ id: number; name: string }>, allLabel: string) => (
    <select className="select w-auto" value={filters[key]} onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.value }))}>
      <option value="all">{allLabel}</option>
      {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <div className="relative flex-1 min-w-[200px]">
          <input className="input ps-9" placeholder="بحث بالاسم أو رقم الطالب أو البريد..." value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && load()} />
        </div>
        {sel('branch', branches, 'كل الفروع')}
        {sel('level', levels, 'كل المستويات')}
        {sel('halaqa', halaqat, 'كل الحلقات')}
        {sel('teacher', teachers, 'كل المعلمين')}
        <select className="select w-auto" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
          <option value="all">كل الحالات</option><option value="active">نشط</option><option value="suspended">موقوف</option>
        </select>
        <select className="select w-auto" value={filters.sub} onChange={(e) => setFilters((f) => ({ ...f, sub: e.target.value }))}>
          <option value="all">كل الاشتراكات</option><option value="active">نشط</option><option value="expired">منتهي</option><option value="none">بلا اشتراك</option>
        </select>
        <button className="btn-outline btn-sm" onClick={() => void load()} title="تحديث"><RefreshCw size={14} /></button>
        <button className="btn-primary btn-sm" onClick={() => setAddOpen(true)}><Plus size={14} /> إضافة طالب</button>
      </div>
      <p className="text-xs text-ink-400 mb-2">إجمالي النتائج: {total}</p>
      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          searchKeys={['name', 'student_number', 'email']}
          exportName="students"
          emptyTitle="لا يوجد طلاب مطابقون"
          emptyHint="جرّب تعديل الفلاتر أو أضف طالبًا جديدًا"
          actions={(r) => (
            <>
              <Link href={`/staff/students/${r.id}`} className="btn-icon !h-8 !w-8" title="الملف الشخصي"><Eye size={14} /></Link>
              <button className="btn-icon !h-8 !w-8" title={r.status === 'active' ? 'إيقاف الحساب' : 'إعادة تفعيل'} onClick={() => void toggleStatus(r)}>
                <UserX size={14} className={r.status === 'active' ? 'text-danger-500' : 'text-ok-600'} />
              </button>
            </>
          )}
        />
      )}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="إضافة طالب جديد" wide>
        <form onSubmit={submitAdd} className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2"><label className="label">الاسم الكامل *</label><input name="name" className="input" required /></div>
          <div><label className="label">البريد الإلكتروني (حساب الدخول) *</label><input name="email" type="email" className="input" dir="ltr" required /></div>
          <div><label className="label">الهاتف</label><input name="phone" className="input" dir="ltr" /></div>
          <div><label className="label">النوع</label><select name="gender" className="select"><option value="male">ذكر</option><option value="female">أنثى</option></select></div>
          <div><label className="label">تاريخ الميلاد</label><input name="birth_date" type="date" className="input" /></div>
          <div><label className="label">الفرع</label><select name="branch_id" className="select"><option value="">—</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
          <div><label className="label">المستوى</label><select name="level_id" className="select"><option value="">—</option>{levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
          <div><label className="label">العنوان</label><input name="address" className="input" /></div>
          <div><label className="label">كلمة مرور مؤقتة</label><input name="password" className="input" dir="ltr" defaultValue="Jeel@2026" /></div>
          <div className="sm:col-span-2 border-t border-ink-100 dark:border-ink-700 pt-4">
            <p className="label !mb-2">بيانات ولي الأمر (اختياري — يُنشأ حساب ولي أمر تلقائيًا)</p>
            <div className="grid sm:grid-cols-3 gap-4">
              <input name="parent_name" className="input" placeholder="اسم ولي الأمر" />
              <input name="parent_phone" className="input" dir="ltr" placeholder="هاتف ولي الأمر" />
              <input name="parent_email" className="input" dir="ltr" placeholder="بريد ولي الأمر" />
            </div>
          </div>
          <div className="sm:col-span-2 flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setAddOpen(false)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} حفظ الطالب</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
