import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** تصحيح واجب وتسجيل الدرجة */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const aId = Number(id);
  const a = get<{ teacher_id: number | null; title: string }>('SELECT teacher_id, title FROM assignments WHERE id = ?', [aId]);
  if (!a) return apiError('الواجب غير موجود', 404);
  const isTeacherOwner = user.role === 'teacher' && user.teacher_id === a.teacher_id;
  if (!isTeacherOwner && !['super_admin', 'admin', 'branch_manager'].includes(user.role)) return apiError('ليس لديك صلاحية للتصحيح', 403);
  const b = await req.json().catch(() => ({})) as { student_id?: number; score?: number; feedback?: string };
  const sid = Number(b.student_id);
  if (!sid) return apiError('يجب تحديد الطالب');
  const sub = get('SELECT id FROM assignment_submissions WHERE assignment_id = ? AND student_id = ?', [aId, sid]);
  if (!sub) return apiError('لم يسلم الطالب هذا الواجب بعد', 400);
  run(`UPDATE assignment_submissions SET score = ?, feedback = ?, status = 'graded', graded_by = ?, graded_at = datetime('now')
    WHERE assignment_id = ? AND student_id = ?`,
    [b.score != null && isFinite(Number(b.score)) ? Number(b.score) : null, String(b.feedback ?? '').slice(0, 500) || null, user.id, aId, sid]);
  audit(user, 'assignment.grade', 'assignment', aId, { student_id: sid, score: b.score });
  const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [sid]);
  if (st) notify([st.user_id], 'assignment_graded', 'تم تصحيح واجبك', `تم تصحيح واجب «${a.title}»${b.score != null ? ` — الدرجة: ${b.score}` : ''}`, '/student/assignments', 'assignment', aId);
  return json({ ok: true });
}
