import { NextRequest } from 'next/server';
import { get, query, run, setting } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';
import { today, addDays } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'finance.view') && user.role !== 'parent') return apiError('ليس لديك صلاحية', 403);
  const url = new URL(req.url);
  const params: unknown[] = [];
  let where = '1=1';
  const student = url.searchParams.get('student');
  if (student) { where += ' AND sub.student_id = ?'; params.push(Number(student)); }
  const status = url.searchParams.get('status');
  if (status && status !== 'all') { where += ' AND sub.status = ?'; params.push(status); }
  if (user.role === 'parent' && user.parent_id) { where += ' AND sub.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)'; params.push(user.parent_id); }
  if (user.role === 'branch_manager' && user.branch_id) { where += ' AND sub.branch_id = ?'; params.push(user.branch_id); }
  const rows = query(
    `SELECT sub.*, u.name as student_name, p.name as plan_name, b.name as branch_name
     FROM subscriptions sub JOIN students s ON s.id = sub.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN subscription_plans p ON p.id = sub.plan_id LEFT JOIN branches b ON b.id = sub.branch_id
     WHERE ${where} ORDER BY sub.end_date DESC LIMIT 300`, params);
  return json({ rows });
}

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'finance.manage')) return apiError('ليس لديك صلاحية مالية', 403);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const sid = Number(b.student_id);
  if (!sid) return apiError('يجب تحديد الطالب');
  const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [sid]);
  if (!st) return apiError('الطالب غير موجود', 404);
  const start = String(b.start_date ?? today()).slice(0, 10);
  const period = String(b.period ?? 'monthly');
  const days = { monthly: 30, quarterly: 90, semiannual: 180, yearly: 365, custom: Number(b.custom_days) || 30 }[period] ?? 30;
  const amount = Number(b.amount);
  if (!isFinite(amount) || amount <= 0) return apiError('قيمة الاشتراك غير صحيحة');
  const end = addDays(start, days);
  const id = run(`INSERT INTO subscriptions(student_id, plan_id, branch_id, start_date, end_date, amount, status, payment_status, created_by)
    VALUES(?,?,?,?,?,?, 'active', 'unpaid', ?)`,
    [sid, Number(b.plan_id) || null, Number(b.branch_id) || null, start, end, amount, user.id]).lastInsertRowid;
  audit(user, 'subscription.create', 'subscription', id, { student_id: sid, amount, period });
  notify([st.user_id], 'subscription', 'اشتراك جديد', `تم تفعيل اشتراكك حتى ${end}`, '/student/progress', 'subscription', id);
  return json({ id, end }, 201);
}
