import { NextRequest } from 'next/server';
import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'enrollment.view')) return apiError('ليس لديك صلاحية', 403);
  const url = new URL(req.url);
  const status = url.searchParams.get('status');
  const params: unknown[] = [];
  let where = '1=1';
  if (status && status !== 'all') { where += ' AND ea.status = ?'; params.push(status); }
  if (user.role === 'branch_manager' && user.branch_id) { where += ' AND ea.branch_id = ?'; params.push(user.branch_id); }
  const rows = query(
    `SELECT ea.*, b.name as branch_name, l.name as level_name
     FROM enrollment_applications ea LEFT JOIN branches b ON b.id = ea.branch_id LEFT JOIN levels l ON l.id = ea.level_id
     WHERE ${where} ORDER BY ea.created_at DESC LIMIT 300`, params);
  return json({ rows });
}
