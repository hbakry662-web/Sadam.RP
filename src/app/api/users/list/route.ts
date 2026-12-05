import { NextRequest } from 'next/server';
import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'users.manage')) return apiError('ليس لديك صلاحية', 403);
  const url = new URL(req.url);
  const role = url.searchParams.get('role');
  const params: unknown[] = [];
  let where = "u.status != 'x'";
  if (role && role !== 'all') { where += ' AND u.role = ?'; params.push(role); }
  const rows = query(
    `SELECT u.id, u.email, u.name, u.role, u.phone, u.status, u.created_at, u.last_login_at, b.name as branch_name
     FROM users u LEFT JOIN branches b ON b.id = u.branch_id
     WHERE ${where} ORDER BY u.created_at DESC LIMIT 500`, params);
  return json({ rows });
}
