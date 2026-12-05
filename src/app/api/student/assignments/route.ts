import { NextRequest } from 'next/server';
import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** واجبات الطالب المستهدفة وحالة تسليمه */
export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (user.role !== 'student' || !user.student_id) return apiError('متاح للطلاب فقط', 403);
  const rows = query(
    `SELECT a.id, a.title, a.description, a.due_date, a.status, u.name as teacher_name,
      s.submitted_at, s.status, s.score, s.feedback, s.content, s.file_id, s.audio_file_id,
      (s.student_id IS NOT NULL) as submitted
     FROM assignment_targets at2 JOIN assignments a ON a.id = at2.assignment_id
     LEFT JOIN teachers t ON t.id = a.teacher_id LEFT JOIN users u ON u.id = t.user_id
     LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = ?
     WHERE at2.student_id = ? AND a.status = 'active' ORDER BY a.due_date IS NULL, a.due_date DESC, a.id DESC`, [user.student_id, user.student_id]);
  return json({ rows });
}
