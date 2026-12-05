import { NextRequest } from 'next/server';
import { get, query, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'exams.view')) return apiError('ليس لديك صلاحية', 403);
  const rows = query(
    `SELECT er.*, u.name as student_name FROM exam_results er JOIN students s ON s.id = er.student_id JOIN users u ON u.id = s.user_id
     WHERE er.exam_id = ?`, [Number(id)]);
  return json({ rows });
}

/** تسجيل نتائج اختبار (دفعات) */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const exId = Number(id);
  const ex = get<{ teacher_id: number | null; title: string; max_score: number }>('SELECT teacher_id, title, max_score FROM exams WHERE id = ?', [exId]);
  if (!ex) return apiError('الاختبار غير موجود', 404);
  const isTeacherOwner = user.role === 'teacher' && user.teacher_id === ex.teacher_id;
  if (!isTeacherOwner && !['super_admin', 'admin', 'branch_manager'].includes(user.role)) return apiError('ليس لديك صلاحية لتسجيل النتائج', 403);
  const b = await req.json().catch(() => ({})) as { results?: Array<{ student_id: number; score: number; notes?: string }> };
  const results = (b.results ?? []).filter((r) => Number(r.student_id) > 0);
  if (!results.length) return apiError('لا توجد نتائج');
  let saved = 0;
  for (const r of results) {
    const score = Math.max(0, Math.min(ex.max_score, Number(r.score)));
    run(`INSERT INTO exam_results(exam_id, student_id, score, notes, recorded_by, recorded_at) VALUES(?,?,?,?,?,datetime('now'))
      ON CONFLICT(exam_id, student_id) DO UPDATE SET score = excluded.score, notes = excluded.notes, recorded_by = excluded.recorded_by, recorded_at = excluded.recorded_at`,
      [exId, Number(r.student_id), score, r.notes ? String(r.notes).slice(0, 300) : null, user.id]);
    saved++;
    const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [Number(r.student_id)]);
    if (st) notify([st.user_id], 'exam_result', 'نتيجة اختبار جديدة', `تم رصد نتيجتك في «${ex.title}»: ${score} من ${ex.max_score}`, '/student/exams', 'exam', exId);
  }
  run("UPDATE exams SET status = 'graded' WHERE id = ?", [exId]);
  audit(user, 'exam.results', 'exam', exId, { saved });
  return json({ ok: true, saved });
}
