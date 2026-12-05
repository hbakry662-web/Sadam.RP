import { NextRequest } from 'next/server';
import { get, run, query } from '@/lib/db';
import { currentUser, hashPassword } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

const STAFF = ['super_admin', 'admin', 'branch_manager'];

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const sid = Number(id);
  const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [sid]);
  if (!st) return apiError('الطالب غير موجود', 404);
  const isOwner = user.role === 'student' && user.student_id === sid;
  const body = await req.json().catch(() => ({})) as Record<string, unknown>;

  // الطالب يستطيع تحديث بياناته الشخصية فقط
  if (isOwner) {
    const us: string[] = []; const up: unknown[] = [];
    if (body.phone !== undefined) { us.push('phone = ?'); up.push(String(body.phone).slice(0, 20)); }
    if (us.length) run(`UPDATE users SET ${us.join(', ')} WHERE id = ?`, [...up, st.user_id]);
    return json({ ok: true });
  }

  if (!can(user.role, 'students.manage')) return apiError('ليس لديك صلاحية لتعديل بيانات الطالب', 403);
  if (user.role === 'branch_manager' && user.branch_id) {
    const s = get<{ branch_id: number | null }>('SELECT branch_id FROM students WHERE id = ?', [sid]);
    if (s?.branch_id !== user.branch_id) return apiError('الطالب خارج نطاق فرعك', 403);
  }

  const sSets: string[] = []; const sParams: unknown[] = [];
  for (const key of ['branch_id', 'level_id']) if (body[key] !== undefined) { sSets.push(`${key} = ?`); sParams.push(Number(body[key]) || null); }
  for (const key of ['gender', 'birth_date', 'address', 'memorization_level', 'status', 'notes']) if (body[key] !== undefined) { sSets.push(`${key} = ?`); sParams.push(String(body[key]).slice(0, 500)); }
  if (sSets.length) run(`UPDATE students SET ${sSets.join(', ')} WHERE id = ?`, [...sParams, sid]);

  const uSets: string[] = []; const uParams: unknown[] = [];
  for (const key of ['name', 'phone']) if (body[key] !== undefined) { uSets.push(`${key} = ?`); uParams.push(String(body[key]).slice(0, 200)); }
  if (uSets.length) run(`UPDATE users SET ${uSets.join(', ')} WHERE id = ?`, [...uParams, st.user_id]);

  if (body.new_password) {
    const pw = String(body.new_password);
    if (pw.length < 8) return apiError('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
    run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(pw), st.user_id]);
    audit(user, 'student.reset_password', 'student', sid);
  }
  audit(user, 'student.update', 'student', sid, Object.keys(body));
  return json({ ok: true });
}

/** نقل الطالب بين الفروع أو الحلقات */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'students.manage')) return apiError('ليس لديك صلاحية', 403);
  const sid = Number(id);
  const body = await req.json().catch(() => ({})) as Record<string, unknown>;
  const action = String(body.action ?? '');

  if (action === 'move_halaqa') {
    const from = Number(body.from_halaqa), to = Number(body.to_halaqa);
    const target = get<{ status: string; capacity: number }>('SELECT status, capacity FROM halaqat WHERE id = ?', [to]);
    if (!target || target.status !== 'active') return apiError('الحلقة المستهدفة غير نشطة', 400);
    const cnt = get<{ c: number }>("SELECT COUNT(*) c FROM halaqa_students WHERE halaqa_id = ? AND status='active'", [to])?.c ?? 0;
    if (cnt >= target.capacity) return apiError('الحلقة المستهدفة ممتلئة عن سعتها', 400);
    run('UPDATE halaqa_students SET status = ? WHERE halaqa_id = ? AND student_id = ?', ['left', from, sid]);
    run('INSERT OR REPLACE INTO halaqa_students(halaqa_id, student_id, status, joined_at) VALUES(?,?,?,datetime(\'now\'))', [to, sid, 'active']);
    audit(user, 'student.move_halaqa', 'student', sid, { from, to });
    return json({ ok: true });
  }
  if (action === 'move_branch') {
    const to = Number(body.to_branch);
    run('UPDATE students SET branch_id = ? WHERE id = ?', [to, sid]);
    audit(user, 'student.move_branch', 'student', sid, { to });
    return json({ ok: true });
  }
  if (action === 'assign_halaqa') {
    const to = Number(body.halaqa_id);
    const target = get<{ status: string; capacity: number }>('SELECT status, capacity FROM halaqat WHERE id = ?', [to]);
    if (!target || target.status !== 'active') return apiError('الحلقة غير نشطة', 400);
    const cnt = get<{ c: number }>("SELECT COUNT(*) c FROM halaqa_students WHERE halaqa_id = ? AND status='active'", [to])?.c ?? 0;
    if (cnt >= target.capacity) return apiError('الحلقة ممتلئة عن سعتها', 400);
    run('INSERT OR IGNORE INTO halaqa_students(halaqa_id, student_id, status, joined_at) VALUES(?,?,?,datetime(\'now\'))', [to, sid, 'active']);
    audit(user, 'student.assign_halaqa', 'student', sid, { to });
    return json({ ok: true });
  }
  return apiError('إجراء غير معروف', 400);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'students.manage')) return apiError('ليس لديك صلاحية', 403);
  const sid = Number(id);
  const st = get<{ user_id: number; student_number: string }>('SELECT user_id, student_number FROM students WHERE id = ?', [sid]);
  if (!st) return apiError('الطالب غير موجود', 404);
  // تعطيل الحساب (حذف منطقي) — بيانات الطالب تبقى للسجلات
  run("UPDATE users SET status = 'suspended' WHERE id = ?", [st.user_id]);
  run("UPDATE students SET status = 'suspended' WHERE id = ?", [sid]);
  run("UPDATE halaqa_students SET status = 'left' WHERE student_id = ?", [sid]);
  audit(user, 'student.suspend', 'student', sid, { student_number: st.student_number });
  return json({ ok: true });
}
