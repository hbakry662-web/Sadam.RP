'use client';
import { useEffect, useRef, useState } from 'react';
import { Play, Pause, Mic, Square, Upload, Loader2 } from 'lucide-react';
import { useToast } from './toast';

/* مشغل صوتي بسيط يعمل عبر نقطة الوصول المصرح بها /api/files/[id] */
export function AudioPlayer({ src, compact }: { src: string; compact?: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const [err, setErr] = useState(false);

  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (playing) { a.pause(); } else { a.play().catch(() => setErr(true)); }
  };
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  if (err) return <span className="text-xs text-danger-600">تعذر تشغيل التسجيل</span>;
  return (
    <div className={`flex items-center gap-2 ${compact ? '' : 'bg-ink-50 dark:bg-ink-700/50 rounded-xl p-2'}`}>
      <audio ref={ref} src={src} preload="metadata"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 0)}
        onEnded={() => { setPlaying(false); setPos(0); }}
        onError={() => setErr(true)} />
      <button onClick={toggle} className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${playing ? 'bg-danger-500' : 'bg-brand-700 hover:bg-brand-600'}`} aria-label="تشغيل">
        {playing ? <Pause size={15} /> : <Play size={15} className="-ms-0.5" />}
      </button>
      <div className="flex-1 h-1.5 rounded-full bg-ink-200 dark:bg-ink-600 overflow-hidden min-w-[80px] cursor-pointer"
        onClick={(e) => { const a = ref.current; if (a && dur) a.currentTime = ((e.clientX - e.currentTarget.getBoundingClientRect().left) / e.currentTarget.getBoundingClientRect().width) * dur; }}>
        <div className="h-full bg-brand-600" style={{ width: dur ? `${(pos / dur) * 100}%` : '0%' }} />
      </div>
      <span className="text-[11px] text-ink-400 tabular-nums shrink-0">{fmt(pos)}/{dur ? fmt(dur) : '--:--'}</span>
    </div>
  );
}

/* تسجيل صوتي داخل التطبيق (MediaRecorder) أو رفع ملف من الجهاز */
export function AudioRecorder({ onDone, uploadUrl, label = 'تسجيل التسميع', accept = 'audio/*', maxMb = 20, getExtra }: { onDone?: () => void; uploadUrl: string; label?: string; accept?: string; maxMb?: number; getExtra?: () => Record<string, string> }) {
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const { push } = useToast();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' });
        setPreview(URL.createObjectURL(blob));
        upload(blob, `تسميع-${new Date().toISOString().slice(0, 10)}.${blob.type.includes('ogg') ? 'ogg' : 'webm'}`, blob.type);
      };
      rec.start();
      mediaRef.current = rec;
      setRecording(true);
      setSeconds(0);
      timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      push('error', 'تعذر الوصول إلى الميكروفون — تأكد من السماح بالوصول');
    }
  };
  const stop = () => {
    mediaRef.current?.stop();
    setRecording(false);
    if (timer.current) clearInterval(timer.current);
  };
  const upload = async (blob: Blob, name: string, mime: string) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', blob, name);
      for (const [k, v] of Object.entries(getExtra?.() ?? {})) if (v !== '' && v != null) fd.append(k, String(v));
      const res = await fetch(uploadUrl, { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل الرفع');
      push('success', 'تم إرسال التسميع بنجاح — في انتظار مراجعة المعلم');
      setPreview(null);
      onDone?.();
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'فشل رفع التسجيل');
    } finally {
      setUploading(false);
    }
  };
  const onFile = (f: File | null) => {
    if (!f) return;
    if (f.size > maxMb * 1024 * 1024) { push('error', `حجم الملف يتجاوز ${maxMb} ميجابايت`); return; }
    if (!f.type.startsWith('audio/') && !/\.(mp3|wav|ogg|webm|m4a)$/i.test(f.name)) { push('error', 'الملف المرفوع ليس ملفًا صوتيًا مدعومًا'); return; }
    upload(f, f.name, f.type || 'audio/mpeg');
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {uploading && <span className="inline-flex items-center gap-2 text-sm text-info-600"><Loader2 size={16} className="animate-spin" /> جارٍ الرفع...</span>}
      {!recording ? (
        <button onClick={start} disabled={uploading} className="btn-primary">
          <Mic size={16} /> {seconds ? 'تسجيل جديد' : label}
        </button>
      ) : (
        <button onClick={stop} className="btn-danger">
          <Square size={16} /> إيقاف وإرسال ({String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')})
        </button>
      )}
      <label className="btn-outline cursor-pointer">
        <Upload size={16} /> رفع ملف صوتي
        <input type="file" accept={accept} className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
      </label>
      {preview && <audio src={preview} controls className="h-9" />}
    </div>
  );
}
