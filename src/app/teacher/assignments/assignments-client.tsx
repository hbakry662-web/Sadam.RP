'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, RefreshCw, ClipboardList, Archive } from 'lucide-react';
import { Modal } from '@/components/client-ui';
import { useToast } from '@/components/toast';
import { Badge, EmptyState, Progress } from '@/components/ui';
import { fmtDateShort } from '@/lib/utils';

type Row = Record<string, unknown>;

export function TeacherAssignments({ halaqat }: { halaqat: Array<{ id: number; name: string; student_count: number }> }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<Row | null>(null);
  const [subs, setSubs] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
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

  const openDetail = async (row: Row) => {
    setDetail(row);
    const res = await fetch(`/api/assignments/${row.id}`);
    const data = await res.json();
    if (res.ok) setSubs(data.submissions ?? []);
  };

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch('/api/r/assignments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تم إنشاء الواجب وإشعار طلاب الحلقة');
      setCreateOpen(false);
      load();
    } finally { setBusy(false); }
  };

  const grade = async (studentId: number) => {
    if (!detail) return;
    const score = (document.getElementById(`score-${studentId}`) as HTMLInputElement)?.value;
    const feedback = (document.getElementById(`fb-${studentId}`) as HTMLTextAreaElement)?.value;
    const res = await fetch(`/api/assignments/${detail.id}/grade`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_id: studentId, score: score ? Number(score) : null, feedback }),
    });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); return; }
    push('success', 'تم حفظ التصحيح وإشعار الطالب');
    void openDetail(detail);
    load();
  };

  const archive = async (row: Row) => {
    const res = await fetch(`/api/r/assignments/${row.id}`, { method: 'DELETE' });
    if (res.ok) { push('success', 'تم أرشفة الواجب'); load(); } else push('error', 'تعذر الأرشفة');
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
        <div className="flex-1" />
        <button className="btn-primary btn-sm" onClick={() => setCreateOpen(true)}><Plus size={14} /> واجب جديد</button>
      </div>
      {rows.length ? (
        <div className="space-y-3">
          {rows.map((a) => {
            const t = Number(a.targets_count ?? 0), s = Number(a.submissions_count ?? 0);
            return (
              <div key={String(a.id)} className="rounded-xl border border-ink-100 dark:border-ink-700 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <button className="font-bold text-sm hover:text-brand-700" onClick={() => void openDetail(a)}>{String(a.title)}</button>
                    <div className="text-xs text-ink-400 mt-0.5">{String(a.halaqa_name ?? '—')} • {a.due_date ? `التسليم: ${fmtDateShort(String(a.due_date))}` : 'بلا موعد'}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={a.status === 'active' ? 'green' : 'gray'}>{a.status === 'active' ? 'نشط' : 'مؤرشف'}</Badge>
                    <div className="flex items-center gap-2 w-36"><Progress value={t ? (s / t) * 100 : 0} /><span className="text-xs shrink-0">{s}/{t}</span></div>
                    <button className="btn-outline btn-sm" onClick={() => void openDetail(a)}>التفاصيل والتصحيح</button>
                    {a.status === 'active' && <button className="btn-icon !h-8 !w-8" title="أرشفة" onClick={() => void archive(a)}><Archive size={14} /></button>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : <EmptyState icon={<ClipboardList size={24} />} title="لا توجد واجبات" hint="أنشئ أول واجب لحلقة من زر «واجب جديد»" />}

      {/* إنشاء واجب */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="واجب جديد">
        <form onSubmit={create} className="space-y-4">
          <div><label className="label">العنوان *</label><input name="title" className="input" required /></div>
          <div><label className="label">الوصف والتعليمات</label><textarea name="description" className="input" rows={3} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">الحلقة *</label>
              <select name="halaqa_id" className="select" required>
                {halaqat.map((h) => <option key={h.id} value={h.id}>{h.name} ({h.student_count} طالب)</option>)}
              </select>
            </div>
            <div><label className="label">موعد التسليم</label><input name="due_date" type="date" className="input" /></div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setCreateOpen(false)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} إنشاء وإشعار الطلاب</button>
          </div>
        </form>
      </Modal>

      {/* تفاصيل وتصحيح */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `الواجب: ${String(detail.title)}` : ''} wide>
        <p className="text-sm text-ink-500 mb-3">{String(detail?.description ?? '')}</p>
        <div className="space-y-3 max-h-[55vh] overflow-y-auto">
          {subs.map((s) => {
            const submitted = !!s.submitted_at;
            return (
              <div key={String(s.student_id)} className="rounded-xl border border-ink-100 dark:border-ink-700 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <b className="text-sm">{String(s.student_name)}</b>
                  <div className="flex items-center gap-2">
                    <Badge tone={s.status === 'graded' ? 'green' : submitted ? 'blue' : 'gold'}>
                      {s.status === 'graded' ? 'مصحح' : submitted ? `سلم ${fmtDateShort(String(s.submitted_at))}` : 'لم يسلم'}
                    </Badge>
                    {s.score != null && <Badge tone="gold">{String(s.score)} درجة</Badge>}
                  </div>
                </div>
                {s.content && <p className="text-xs bg-ink-50 dark:bg-ink-700/40 rounded-lg p-2 mb-2 whitespace-pre-wrap">{String(s.content)}</p>}
                {s.audio_file_id && <audio controls src={`/api/files/${s.audio_file_id}`} className="w-full mb-2" />}
                {s.file_id && <a href={`/api/files/${s.file_id}`} target="_blank" className="text-xs text-brand-700 hover:underline">📎 مرفق الطالب</a>}
                {s.feedback && <p className="text-xs text-ink-400 mt-1">ملاحظاتك السابقة: {String(s.feedback)}</p>}
                {submitted && (
                  <div className="mt-2 flex gap-2">
                    <input id={`score-${s.student_id}`} type="number" min="0" max="100" className="input !w-24" placeholder="الدرجة" defaultValue={s.score != null ? String(s.score) : ''} />
                    <textarea id={`fb-${s.student_id}`} className="input flex-1" rows={1} placeholder="ملاحظات للطالب" defaultValue={String(s.feedback ?? '')} />
                    <button className="btn-primary btn-sm shrink-0" onClick={() => void grade(Number(s.student_id))}>حفظ التصحيح</button>
                  </div>
                )}
              </div>
            );
          })}
          {!subs.length && <EmptyState title="لا طلاب مستهدفين" />}
        </div>
      </Modal>
    </>
  );
}
