'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Send } from 'lucide-react';
import { Modal } from '@/components/client-ui';
import { useToast } from '@/components/toast';
import { Badge, EmptyState, Progress } from '@/components/ui';
import { AudioPlayer } from '@/components/audio';
import { fmtDateShort, fmtDateTime } from '@/lib/utils';

type Row = Record<string, unknown>;

export function StudentAssignments() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Row | null>(null);
  const [content, setContent] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [audio, setAudio] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/student/assignments');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);

  const submit = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('content', content);
      if (file) fd.append('file', file);
      if (audio) fd.append('audio', audio);
      const res = await fetch(`/api/assignments/${detail.id}/submit`, { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تم تسليم الواجب بنجاح');
      setDetail(null);
      setContent(''); setFile(null); setAudio(null);
      load();
    } finally { setBusy(false); }
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  const done = rows.filter((r) => r.submitted).length;
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="flex items-center gap-2 w-48"><Progress value={rows.length ? (done / rows.length) * 100 : 0} /><span className="text-xs font-bold">{done}/{rows.length} سُلّم</span></div>
        <div className="flex-1" />
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
      </div>
      {rows.length ? (
        <div className="space-y-3">
          {rows.map((a) => (
            <div key={String(a.id)} className={`rounded-xl border p-4 ${a.submitted ? 'border-ink-100 dark:border-ink-700' : 'border-gold-400 dark:border-gold-600'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <button className="font-bold text-sm hover:text-brand-700" onClick={() => { setDetail(a); setContent(String(a.content ?? '')); }}>{String(a.title)}</button>
                  <div className="text-xs text-ink-400 mt-0.5">{String(a.teacher_name ?? '—')} • {a.due_date ? `التسليم: ${fmtDateShort(String(a.due_date))}` : 'بلا موعد'}</div>
                </div>
                <div className="flex items-center gap-2">
                  {a.status === 'graded' ? <Badge tone="green">الدرجة: {String(a.score)}</Badge>
                    : a.submitted ? <Badge tone="blue">سُلّم {fmtDateTime(String(a.submitted_at))}</Badge>
                    : <Badge tone="gold">لم يُسلَّم</Badge>}
                  {!a.submitted && <button className="btn-primary btn-sm" onClick={() => { setDetail(a); setContent(''); }}><Send size={13} /> تسليم</button>}
                  {a.submitted && <button className="btn-outline btn-sm" onClick={() => { setDetail(a); setContent(String(a.content ?? '')); }}>التفاصيل</button>}
                </div>
              </div>
              {a.feedback && <p className="text-xs text-ink-500 mt-2 bg-ink-50 dark:bg-ink-700/40 rounded-lg p-2">ملاحظات المعلم: {String(a.feedback)}</p>}
            </div>
          ))}
        </div>
      ) : <EmptyState title="لا توجد واجبات موجهة إليك" hint="ستظهر هنا واجبات معلمك فور إضافتها" />}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? String(detail.title) : ''} wide>
        <p className="text-sm text-ink-500 mb-3 whitespace-pre-wrap">{String(detail?.description ?? '')}</p>
        {detail?.submitted && detail.audio_file_id && <div className="mb-3"><span className="text-xs text-ink-400 block mb-1">تسليمك الصوتي:</span><AudioPlayer src={`/api/files/${detail.audio_file_id}`} /></div>}
        {detail?.submitted && detail.file_id && <a href={`/api/files/${detail.file_id}`} target="_blank" className="text-xs text-brand-700 hover:underline block mb-3">📎 مرفقك السابق</a>}
        <div className="space-y-3">
          <div><label className="label">إجابتك</label><textarea className="input" rows={4} value={content} onChange={(e) => setContent(e.target.value)} placeholder="اكتب إجابتك أو ملخص تسميعك..." /></div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="label">مرفق (اختياري)</label><input type="file" className="input" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
            <div><label className="label">تسجيل صوتي (اختياري)</label><input type="file" accept="audio/*" className="input" onChange={(e) => setAudio(e.target.files?.[0] ?? null)} /></div>
          </div>
          <button className="btn-primary w-full" disabled={busy} onClick={() => void submit()}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} تسليم الواجب</button>
        </div>
      </Modal>
    </>
  );
}
