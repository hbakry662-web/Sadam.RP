import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';
import { storeFile } from '@/lib/files';
import { today } from '@/lib/utils';

export const dynamic = 'force-dynamic';

/** تسليم واجب من الطالب */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (user.role !== 'student' || !user.student_id) return apiError('التسليم متاح للطلاب فقط', 403);
  const aId = Number(id);
  const a = get<{ teacher_id: number | null; title: string; due_date: string | null }>('SELECT teacher_id, title, due_date FROM assignments WHERE id = ?', [aId]);
  if (!a) return apiError('الواجب غير موجود', 404);
  const targeted = get('SELECT 1 FROM assignment_targets WHERE assignment_id = ? AND student_id = ?', [aId, user.student_id]);
  if (!targeted) return apiError('هذا الواجب غير موجه إليك', 403);

  const content = String((await req.json().catch(() => ({})) as { content?: string }).content ?? '').slice(0, 2000);
  let fileId: number | null = null;
  let audioId: number | null = null;

  // ملفات إضافية عبر multipart
  const ct = req.headers.get('content-type') ?? '';
  if (ct.includes('multipart/form-data')) {
    const form = await req.formData();
    const text = String(form.get('content') ?? '').slice(0, 2000);
    const f = form.get('file');
    const aud = form.get('audio');
    if (f instanceof File) fileId = (await storeFile(f, 'attachment', user.id)).id;
    if (aud instanceof File) audioId = (await storeFile(aud, 'audio', user.id)).id;
    const late = a.due_date && today() > a.due_date ? 'late' : 'submitted';
    run(`INSERT INTO assignment_submissions(assignment_id, student_id, content, file_id, audio_file_id, submitted_at, status)
      VALUES(?,?,?,?,?,datetime('now'),?)
      ON CONFLICT(assignment_id, student_id) DO UPDATE SET content = excluded.content, file_id = excluded.file_id,
        audio_file_id = excluded.audio_file_id, submitted_at = excluded.submitted_at, status = excluded.status`,
      [aId, user.student_id, text || content, fileId, audioId, late]);
  } else {
    const late = a.due_date && today() > a.due_date ? 'late' : 'submitted';
    run(`INSERT INTO assignment_submissions(assignment_id, student_id, content, submitted_at, status)
      VALUES(?,?,?,datetime('now'),?)
      ON CONFLICT(assignment_id, student_id) DO UPDATE SET content = excluded.content, submitted_at = excluded.submitted_at, status = excluded.status`,
      [aId, user.student_id, content, late]);
  }
  audit(user, 'assignment.submit', 'assignment', aId);
  if (a.teacher_id) {
    const t = get<{ user_id: number }>('SELECT user_id FROM teachers WHERE id = ?', [a.teacher_id]);
    if (t) notify([t.user_id], 'assignment', 'تسليم واجب جديد', `سلَّم ${user.name} واجب «${a.title}»`, '/teacher/assignments', 'assignment', aId);
  }
  return json({ ok: true }, 201);
}
