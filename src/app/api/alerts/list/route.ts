import { NextRequest } from 'next/server';
import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'alerts.view')) return apiError('ليس لديك صلاحية', 403);
  const url = new URL(req.url);
  const params: unknown[] = [];
  let where = '1=1';
  const status = url.searchParams.get('status');
  if (status && status !== 'all') { where += ' AND sa.status = ?'; params.push(status); }
  const category = url.searchParams.get('category');
  if (category && category !== 'all') { where += ' AND sa.category = ?'; params.push(category); }
  const rows = query(
    `SELECT sa.*, u.name as assignee_name FROM system_alerts sa LEFT JOIN users u ON u.id = sa.assignee_user_id
     WHERE ${where} ORDER BY CASE sa.severity WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, sa.created_at DESC LIMIT 300`, params);
  return json({ rows });
}
