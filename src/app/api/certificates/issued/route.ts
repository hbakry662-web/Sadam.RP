import { NextRequest } from 'next/server';
import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const url = new URL(req.url);
  const student = url.searchParams.get('student');
  const params: unknown[] = [];
  let where = '1=1';
  if (student) { where += ' AND c.student_id = ?'; params.push(Number(student)); }
  if (user.role === 'student' && user.student_id) { where += ' AND c.student_id = ?'; params.push(user.student_id); }
  if (user.role === 'parent' && user.parent_id) { where += ' AND c.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)'; params.push(user.parent_id); }
  if (user.role === 'branch_manager' && user.branch_id) { where += ' AND s.branch_id = ?'; params.push(user.branch_id); }
  const rows = query(
    `SELECT c.*, u.name as student_name, u2.name as approved_by_name, c.verification_count as verifications
     FROM certificates c JOIN students s ON s.id = c.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN users u2 ON u2.id = c.approved_by
     WHERE ${where} ORDER BY c.issued_at DESC LIMIT 300`, params);
  return json({ rows });
}
