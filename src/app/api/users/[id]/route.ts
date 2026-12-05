import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser, hashPassword } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'users.manage')) return apiError('ليس لديك صلاحية', 403);
  const uid = Number(id);
  const target = get<{ role: string; id: number }>('SELECT id, role FROM users WHERE id = ?', [uid]);
  if (!target) return apiError('المستخدم غير موجود', 404);
  if (target.role === 'super_admin' && user.role !== 'super_admin') return apiError('لا يمكن تعديل حساب المدير العام', 403);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const sets: string[] = []; const vals: unknown[] = [];
  for (const key of ['name', 'phone', 'status', 'notes'] as const) {
    if (b[key] !== undefined) { sets.push(`${key} = ?`); vals.push(String(b[key]).slice(0, 300)); }
  }
  if (b.branch_id !== undefined) { sets.push('branch_id = ?'); vals.push(Number(b.branch_id) || null); }
  if (b.role !== undefined && ['super_admin', 'admin', 'supervisor', 'accountant', 'branch_manager', 'teacher', 'student', 'parent'].includes(String(b.role))) {
    if (String(b.role) === 'super_admin' && user.role !== 'super_admin') return apiError('لا يمكن ترقية مستخدم إلى مدير عام', 403);
    sets.push('role = ?'); vals.push(String(b.role));
  }
  if (sets.length) run(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...vals, uid]);
  if (b.new_password) {
    const pw = String(b.new_password);
    if (pw.length < 8) return apiError('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
    run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(pw), uid]);
    run('DELETE FROM sessions WHERE user_id = ?', [uid]);
    audit(user, 'user.reset_password', 'user', uid);
  }
  audit(user, 'user.update', 'user', uid, Object.keys(b));
  return json({ ok: true });
}
