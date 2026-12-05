import { NextRequest } from 'next/server';
import { get, query, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';
import { storeFile } from '@/lib/files';

export const dynamic = 'force-dynamic';

/** إرسال تسميع صوتي من الطالب (تسجيل مباشر أو رفع ملف) */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (user.role !== 'student' || !user.student_id) return apiError('التسميع متاح للطلاب فقط', 403);
  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) return apiError('لم يتم إرسال التسجيل الصوتي');
  const surah = Number(form.get('surah')) || 1;
  const fromAyah = Number(form.get('from_ayah')) || 1;
  const toAyah = Number(form.get('to_ayah')) || 1;
  const duration = Number(form.get('duration_seconds')) || 0;
  const source = String(form.get('source') ?? 'recorded') === 'uploaded' ? 'uploaded' : 'recorded';

  // حلقة الطالب ومعلمها
  const hs = query<{ halaqa_id: number }>('SELECT halaqa_id FROM halaqa_students WHERE student_id = ? AND status = ?', [user.student_id, 'active']);
  const halaqaId = hs[0]?.halaqa_id ?? null;
  const teacherId = halaqaId ? get<{ teacher_id: number | null }>('SELECT teacher_id FROM halaqat WHERE id = ?', [halaqaId])?.teacher_id ?? null : null;

  try {
    const stored = await storeFile(file, 'audio', user.id);
    const subId = run(`INSERT INTO quran_submissions(student_id, halaqa_id, teacher_id, surah, from_ayah, to_ayah, status)
      VALUES(?,?,?,?,?,?, 'pending')`, [user.student_id, halaqaId, teacherId, surah, fromAyah, toAyah]).lastInsertRowid;
    const recId = run(`INSERT INTO audio_records(submission_id, student_id, teacher_id, halaqa_id, surah, from_ayah, to_ayah, file_id, duration_seconds, source, status)
      VALUES(?,?,?,?,?,?,?,?,?,?,'new')`,
      [subId, user.student_id, teacherId, halaqaId, surah, fromAyah, toAyah, stored.id, duration, source]).lastInsertRowid;
    audit(user, 'recitation.submit', 'audio_record', recId, { surah, fromAyah, toAyah, source });
    if (teacherId) {
      const t = get<{ user_id: number }>('SELECT user_id FROM teachers WHERE id = ?', [teacherId]);
      if (t) notify([t.user_id], 'recitation', 'تسجيل تسميع جديد', `أرسل ${user.name} تسميعًا جديدًا للمراجعة`, '/teacher/recitations', 'audio_record', recId);
    }
    return json({ id: recId, file_id: stored.id }, 201);
  } catch (e) {
    return apiError(e instanceof Error ? e.message : 'فشل حفظ التسجيل', 400);
  }
}
