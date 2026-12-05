import { NextRequest } from 'next/server';
import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const params: unknown[] = [];
  let where = '1=1';
  if (user.role === 'teacher' && user.teacher_id) { where = 'cr.requested_by = ?'; params.push(user.id); }
  if (user.role === 'branch_manager' && user.branch_id) { where += ' AND s.branch_id = ?'; params.push(user.branch_id); }
  const rows = query(
    `SELECT cr.*, u.name as student_name, u2.name as requester_name
     FROM certificate_requests cr
     JOIN students s ON s.id = cr.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN users u2 ON u2.id = cr.requested_by
     WHERE ${where} ORDER BY cr.created_at DESC LIMIT 200`, params);
  return json({ rows });
}
