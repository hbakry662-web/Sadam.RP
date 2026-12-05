'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, History } from 'lucide-react';
import { Modal } from '@/components/client-ui';
import { useToast } from '@/components/toast';
import { Badge, EmptyState } from '@/components/ui';
import { AudioPlayer, AudioRecorder } from '@/components/audio';
import { fmtDateShort, SUBMISSION_STATUS } from '@/lib/utils';
import { surahLabelSafe } from '@/lib/recitation-utils';

type Row = Record<string, unknown>;

const STATUS_TONE: Record<string, 'green' | 'red' | 'blue' | 'gold' | 'gray'> = {
  new: 'gold', in_review: 'blue', reviewed: 'blue', retry: 'red', approved: 'green',
};

export function MyRecitations() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [surah, setSurah] = useState('67');
  const [fromAyah, setFromAyah] = useState('1');
  const [toAyah, setToAyah] = useState('10');
  const [compareFor, setCompareFor] = useState<Row | null>(null);
  const [compareRows, setCompareRows] = useState<Row[]>([]);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/recitations/archive');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);

  const openCompare = async (row: Row) => {
    setCompareFor(row);
    const res = await fetch(`/api/recitations/archive?student=${row.student_id}`);
    const data = await res.json();
    setCompareRows((data.rows ?? []).filter((r: Row) => Number(r.surah) === Number(row.surah)));
  };

  if (loading) return <div className="flex justify-center py-10"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <div className="rounded-2xl border border-brand-200 dark:border-brand-700 bg-brand-50/50 dark:bg-brand-900/20 p-5">
        <h3 className="section-title mb-3">🎙️ سجّل تسميعك وأرسله لمعلمك</h3>
        <div className="grid grid-cols-3 gap-3 mb-4 max-w-xl">
          <div>
            <label className="label">السورة</label>
            <select className="select" value={surah} onChange={(e) => { setSurah(e.target.value); setFromAyah('1'); }}>
              {Array.from({ length: 114 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{surahLabelSafe(n)}</option>)}
            </select>
          </div>
          <div><label className="label">من آية</label><input type="number" min="1" className="input" value={fromAyah} onChange={(e) => setFromAyah(e.target.value)} /></div>
          <div><label className="label">إلى آية</label><input type="number" min="1" className="input" value={toAyah} onChange={(e) => setToAyah(e.target.value)} /></div>
        </div>
        <AudioRecorder
          uploadUrl="/api/recitations"
          getExtra={() => ({ surah, from_ayah: fromAyah, to_ayah: toAyah, source: 'recorded' })}
          onDone={() => { push('success', 'تم إرسال تسميعك لمعلمك بنجاح'); load(); }}
        />
        <p className="text-xs text-ink-400 mt-2">يمكنك التسجيل مباشرة من الميكروفون أو رفع ملف صوتي (mp3/wav/ogg/m4a). تُحفظ تسجيلاتك في أرشيف دائم ومحمي ولا يطّلع عليها إلا أنت ومعلمك والإدارة.</p>
      </div>

      <div className="flex flex-wrap gap-2 no-print">
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
      </div>
      <div className="card">
        {rows.length ? (
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {rows.map((r) => (
              <li key={String(r.id)} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div>
                    <b className="text-sm">{surahLabelSafe(Number(r.surah))} (آيات {String(r.from_ayah)}–{String(r.to_ayah)})</b>
                    <span className="text-xs text-ink-400"> • {fmtDateShort(String(r.created_at))}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={STATUS_TONE[String(r.status)] ?? 'gray'}>{SUBMISSION_STATUS[String(r.status)]}</Badge>
                    <button className="btn-outline btn-sm" onClick={() => void openCompare(r)}><History size={13} /> مقارنة</button>
                  </div>
                </div>
                {r.file_id ? <AudioPlayer src={`/api/files/${r.file_id}`} /> : <span className="text-xs text-ink-400">بيانات تجريبية بدون ملف</span>}
                {r.mistakes && <p className="text-xs text-danger-600 mt-1.5">ملاحظات المعلم: {String(r.mistakes)}</p>}
                {r.notes && <p className="text-xs text-ink-500 mt-0.5">{String(r.notes)}</p>}
              </li>
            ))}
          </ul>
        ) : <EmptyState title="لا توجد تسجيلات بعد" hint="سجّل أول تسميع لك من الأعلى" />}
      </div>

      <Modal open={!!compareFor} onClose={() => setCompareFor(null)} title="مقارنة تسجيلاتي" wide>
        <p className="text-sm text-ink-500 mb-3">قارن تطورك بين المحاولات السابقة لنفس السورة:</p>
        <div className="space-y-3 max-h-[55vh] overflow-y-auto">
          {compareRows.map((r, i) => (
            <div key={String(r.id)} className={`rounded-xl border p-4 ${Number(r.id) === Number(compareFor?.id) ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-900/20' : 'border-ink-100 dark:border-ink-700'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-sm">
                <b>{i + 1}. {surahLabelSafe(Number(r.surah))} (آيات {String(r.from_ayah)}–{String(r.to_ayah)})</b>
                <span className="text-xs text-ink-400">{fmtDateShort(String(r.created_at))} • <Badge tone={STATUS_TONE[String(r.status)] ?? 'gray'}>{SUBMISSION_STATUS[String(r.status)]}</Badge></span>
              </div>
              {r.file_id ? <AudioPlayer src={`/api/files/${r.file_id}`} /> : <span className="text-xs text-ink-400">بدون ملف</span>}
            </div>
          ))}
          {!compareRows.length && <EmptyState title="لا توجد تسجيلات سابقة لنفس السورة" />}
        </div>
      </Modal>
    </>
  );
}
