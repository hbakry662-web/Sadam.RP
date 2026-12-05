import { NextRequest } from 'next/server';
import { query, get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'finance.teacher_payments')) return apiError('ليس لديك صلاحية', 403);
  const rows = query(
    `SELECT tp.*, u.name as teacher_name FROM teacher_payments tp
     JOIN teachers t ON t.id = tp.teacher_id JOIN users u ON u.id = t.user_id
     ORDER BY tp.created_at DESC LIMIT 200`);
  return json({ rows });
}

/** صرف مستحق معلق */
export async function PATCH(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'finance.teacher_payments')) return apiError('ليس لديك صلاحية', 403);
  const b = await req.json().catch(() => ({})) as { id?: number };
  const row = get<{ id: number; teacher_id: number; status: string }>('SELECT id, teacher_id, status FROM teacher_payments WHERE id = ?', [Number(b.id)]);
  if (!row) return apiError('غير موجود', 404);
  if (row.status !== 'due') return apiError('تم الصرف مسبقًا', 409);
  run("UPDATE teacher_payments SET status = 'paid', paid_at = date('now') WHERE id = ?", [row.id]);
  audit(user, 'teacher_payment.pay', 'teacher_payment', row.id);
  const t = get<{ user_id: number }>('SELECT user_id FROM teachers WHERE id = ?', [row.teacher_id]);
  if (t) notify([t.user_id], 'payment', 'تم صرف مستحقاتك', 'تم تسجيل صرف المستحقات المعلقة في حسابك', '/teacher/account', 'teacher_payment', row.id);
  return json({ ok: true });
}
