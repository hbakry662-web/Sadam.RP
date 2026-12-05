import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';
import { SUBMISSION_STATUS } from '@/lib/utils';

export const dynamic = 'force-dynamic';

/** تقييم التسجيل من المعلم: قبول/طلب إعادة + تقييم تفصيلي */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const recId = Number(id);
  const rec = get<{ student_id: number; teacher_id: number | null; surah: number; file_id: number }>('SELECT student_id, teacher_id, surah, file_id FROM audio_records WHERE id = ?', [recId]);
  if (!rec) return apiError('التسجيل غير موجود', 404);
  const isTeacherOwner = user.role === 'teacher' && user.teacher_id === rec.teacher_id;
  const isSupervisor = ['supervisor', 'super_admin'].includes(user.role);
  if (!isTeacherOwner && !isSupervisor) return apiError('ليس لديك صلاحية لتقييم هذا التسجيل', 403);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const status = String(b.status ?? 'reviewed');
  if (!['new', 'in_review', 'reviewed', 'retry', 'approved'].includes(status)) return apiError('حالة غير صحيحة');

  const ratings = ['memorization_correctness', 'tajweed_rules', 'articulation', 'fluency', 'waqf', 'mastery'] as const;
  const ratingVals: Record<string, number | null> = {};
  for (const k of ratings) ratingVals[k] = b[k] != null ? Math.max(0, Math.min(5, Number(b[k]))) : null;

  run(`UPDATE audio_records SET status = ?, mistakes = ?, notes = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?`,
    [status, String(b.mistakes ?? '').slice(0, 500) || null, String(b.notes ?? '').slice(0, 500) || null, user.id, recId]);
  if (rec.file_id) {
    const ratingList = ratings.map((k) => ratingVals[k] != null ? `${k}: ${ratingVals[k]}` : null).filter(Boolean);
    run(`INSERT INTO teacher_feedback(audio_record_id, student_id, teacher_id, type, rating, mistakes, comment) VALUES(?,?,?,?,?,?,?)`,
      [recId, rec.student_id, user.teacher_id, 'audio',
       ratingVals.mastery, ratingList.join('، ') || null, String(b.feedback ?? '').slice(0, 500) || String(b.notes ?? '') || null]);
  }
  audit(user, 'recitation.review', 'audio_record', recId, { status });

  // إشعار الطالب بنتيجة المراجعة
  const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [rec.student_id]);
  if (st) {
    const label = SUBMISSION_STATUS[status] ?? status;
    notify([st.user_id], 'recitation', 'تمت مراجعة تسميعك', `حالة تسميعك في سورة رقم ${rec.surah}: ${label}`, '/student/recitations', 'audio_record', recId);
  }
  return json({ ok: true });
}
