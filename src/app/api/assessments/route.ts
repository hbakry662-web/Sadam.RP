import { NextRequest } from 'next/server';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { apiError, json } from '@/lib/api';
import { get, query, run } from '@/lib/db';
import { audit, notify } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'assessments.view') && user.role !== 'student' && user.role !== 'parent') return apiError('ليس لديك صلاحية', 403);
  const url = new URL(req.url);
  const params: unknown[] = [];
  let where = "pa.status != 'draft'";
  const student = url.searchParams.get('student');
  if (student) { where += ' AND pa.student_id = ?'; params.push(Number(student)); }
  if (user.role === 'student' && user.student_id) { where += ' AND pa.student_id = ?'; params.push(user.student_id); }
  if (user.role === 'parent' && user.parent_id) { where += ' AND pa.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)'; params.push(user.parent_id); }
  if (user.role === 'branch_manager' && user.branch_id) { where += ' AND s.branch_id = ?'; params.push(user.branch_id); }
  const rows = query(
    `SELECT pa.*, u.name as student_name, u2.name as teacher_name
     FROM periodic_assessments pa JOIN students s ON s.id = pa.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN teachers t ON t.id = pa.teacher_id LEFT JOIN users u2 ON u2.id = t.user_id
     WHERE ${where} ORDER BY pa.period_end DESC LIMIT 300`, params);
  return json({ rows });
}

/** إنشاء تقييم دوري تفصيلي بمعايير متعددة (المعلم) */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'assessments.manage')) return apiError('ليس لديك صلاحية لإضافة تقييم', 403);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const studentId = Number(b.student_id);
  if (!studentId) return apiError('يجب تحديد الطالب');
  if (user.role === 'teacher' && user.teacher_id) {
    const owned = get('SELECT 1 FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE hs.student_id = ? AND h.teacher_id = ?', [studentId, user.teacher_id]);
    if (!owned) return apiError('الطالب ليس ضمن طلابك', 403);
  }
  const scores = (b.scores ?? {}) as Record<string, number>;
  const criteria = query<{ id: number }>('SELECT id FROM assessment_criteria WHERE active = 1');
  if (!criteria.length) return apiError('لا توجد معايير تقييم معرفة');
  const vals = criteria.map((c) => Number(scores[String(c.id)])).filter((v) => isFinite(v));
  if (vals.length !== criteria.length) return apiError('يجب تقييم جميع المعايير (من 1 إلى 5)');
  const overall = Math.round((vals.reduce((a, v) => a + v, 0) / vals.length) * 20);
  const periodStart = String(b.period_start ?? '').slice(0, 10) || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const periodEnd = String(b.period_end ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10);
  const status = user.role === 'teacher' ? 'submitted' : 'reviewed';
  const id = run(`INSERT INTO periodic_assessments(student_id, teacher_id, period_type, period_start, period_end, overall_score, strengths, weaknesses, recommendations, next_goals, status, reviewed_by)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    [studentId, user.teacher_id ?? null, String(b.period_type ?? 'monthly').slice(0, 20), periodStart, periodEnd,
     overall, String(b.strengths ?? '').slice(0, 500) || null, String(b.weaknesses ?? '').slice(0, 500) || null,
     String(b.recommendations ?? '').slice(0, 500) || null, String(b.next_goals ?? '').slice(0, 500) || null, status,
     status === 'reviewed' ? user.id : null]).lastInsertRowid;
  for (const c of criteria) run('INSERT INTO assessment_results(assessment_id, criteria_id, score) VALUES(?,?,?)', [id, c.id, Number(scores[String(c.id)])]);
  run('INSERT INTO student_performance_history(student_id, assessment_id, overall_score, recorded_at) VALUES(?,?,?,datetime(\'now\'))', [studentId, id, overall]);
  audit(user, 'assessment.create', 'periodic_assessment', id, { student_id: studentId, overall });
  const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [studentId]);
  if (st) {
    notify([st.user_id], 'assessment', 'تقييم دوري جديد', `تمت إضافة تقييم دوري جديد — النتيجة الإجمالية ${overall}%`, '/student/progress', 'periodic_assessment', id);
    const parents = query<{ user_id: number }>('SELECT u.user_id FROM student_parents sp JOIN parents p ON p.id = sp.parent_id JOIN users u ON u.id = p.user_id WHERE sp.student_id = ?', [studentId]);
    notify(parents.map((p) => p.user_id), 'assessment', 'تقييم دوري جديد لابنك', `تمت إضافة تقييم دوري — النتيجة الإجمالية ${overall}%`, '/parent/progress', 'periodic_assessment', id);
  }
  return json({ id, overall }, 201);
}
