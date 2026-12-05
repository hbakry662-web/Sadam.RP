import { NextRequest } from 'next/server';
import { get, query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** تفاصيل واجب + تسليمات الطلاب المستهدفين (للمعلم المالك أو الإدارة) */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const aId = Number(id);
  const a = get<{ teacher_id: number | null }>('SELECT teacher_id FROM assignments WHERE id = ?', [aId]);
  if (!a) return apiError('الواجب غير موجود', 404);
  const allowed = user.teacher_id === a.teacher_id || ['super_admin', 'admin', 'branch_manager', 'supervisor'].includes(user.role);
  if (!allowed) return apiError('ليس لديك صلاحية', 403);
  const assignment = get<Record<string, unknown>>(
    `SELECT a.*, u.name as teacher_name, h.name as halaqa_name
     FROM assignments a LEFT JOIN teachers t ON t.id = a.teacher_id LEFT JOIN users u ON u.id = t.user_id
     LEFT JOIN halaqat h ON h.id = a.halaqa_id WHERE a.id = ?`, [aId]);
  const submissions = query(
    `SELECT at.student_id, u.name as student_name, s.submitted_at, s.status, s.score, s.feedback, s.content, s.file_id, s.audio_file_id
     FROM assignment_targets at
     JOIN students st ON st.id = at.student_id JOIN users u ON u.id = st.user_id
     LEFT JOIN assignment_submissions s ON s.assignment_id = ? AND s.student_id = at.student_id
     WHERE at.assignment_id = ? ORDER BY u.name`, [aId, aId]);
  return json({ assignment, submissions });
}
