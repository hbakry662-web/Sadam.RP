import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { run, setting } from '@/lib/db';

export const UPLOAD_DIR = path.join(process.cwd(), 'storage', 'uploads');

/** تخزين ملف مرفوع باسم عشوائي آمن + سياسة احتفاظ للتسجيلات الصوتية */
export async function storeFile(file: File, kind: string, userId: number): Promise<{ id: number }> {
  const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|ogg|webm|m4a|aac)$/i.test(file.name);
  if (kind === 'audio' && !isAudio) throw new Error('نوع الملف غير مسموح وفق سياسة التسجيلات الصوتية');
  if (!/^(audio|attachment|photo|document)$/.test(kind)) throw new Error('نوع تخزين غير معروف');
  const ext = ((file.name.split('.').pop() ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)) || (isAudio ? 'webm' : 'bin');
  const now = new Date();
  const rel = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const dir = path.join(UPLOAD_DIR, rel);
  fs.mkdirSync(dir, { recursive: true });
  const fname = `${randomUUID()}.${ext}`;
  const buf = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(dir, fname), buf);
  const retentionDays = Number(setting('audio_retention_days', '180'));
  const retention = kind === 'audio' && retentionDays > 0 ? new Date(now.getTime() + retentionDays * 86400000).toISOString().slice(0, 10) : null;
  const id = run('INSERT INTO files(kind, original_name, mime, size_bytes, storage_path, uploaded_by, retention_until) VALUES(?,?,?,?,?,?,?)',
    [kind, file.name.slice(0, 200), file.type.slice(0, 80) || 'application/octet-stream', buf.length, `${rel}/${fname}`, userId, retention]).lastInsertRowid;
  return { id };
}
