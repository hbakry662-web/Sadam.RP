import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser, hashPassword } from '@/lib/auth';
import { can, ROLES, ROLE_LABEL } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** إنشاء مستخدم بأي دور (المدير العام) */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'users.manage')) return apiError('ليس لديك صلاحية لإدارة المستخدمين', 403);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const email = String(b.email ?? '').trim().toLowerCase();
  const name = String(b.name ?? '').trim();
  const role = String(b.role ?? '');
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return apiError('بريد إلكتروني غير صالح');
  if (!name) return apiError('الاسم مطلوب');
  if (!ROLES.includes(role as (typeof ROLES)[number])) return apiError('دور غير صحيح');
  if (role === 'super_admin' && user.role !== 'super_admin') return apiError('لا يمكن إنشاء حساب مدير عام إلا من المدير العام', 403);
  if (get('SELECT id FROM users WHERE email = ?', [email])) return apiError('البريد الإلكتروني مستخدم بالفعل');
  const password = String(b.password || 'Jeel@2026');
  const branchId = Number(b.branch_id) || null;
  const uid = run('INSERT INTO users(email, password_hash, name, role, phone, branch_id, status, notes) VALUES(?,?,?,?,?,?,?,?)',
    [email, hashPassword(password), name, role, b.phone ? String(b.phone).slice(0, 20) : null, branchId, 'active', b.notes ? String(b.notes).slice(0, 300) : null]).lastInsertRowid;
  // إنشاء الملف المرتبط بالدور
  if (role === 'student') {
    const num = `S-${new Date().getFullYear()}-${String((get<{ c: number }>('SELECT COUNT(*) c FROM students')?.c ?? 0) + 1).padStart(3, '0')}`;
    run('INSERT INTO students(user_id, student_number, branch_id, join_date, status) VALUES(?,?,?,date(\'now\'),?)', [uid, num, branchId, 'active']);
  } else if (role === 'teacher') {
    const num = `T-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
    run('INSERT INTO teachers(user_id, teacher_number, branch_id, join_date, status) VALUES(?,?,?,date(\'now\'),?)', [uid, num, branchId, 'active']);
  } else if (role === 'parent') {
    run('INSERT INTO parents(user_id, relation) VALUES(?,?)', [uid, 'ولي أمر']);
  }
  run('INSERT OR IGNORE INTO user_roles(user_id, role_key) VALUES(?,?)', [uid, role]);
  if (role === 'branch_manager' && branchId) run('UPDATE branches SET manager_user_id = ? WHERE id = ?', [uid, branchId]);
  audit(user, 'user.create', 'user', uid, { email, role });
  return json({ id: uid, temp_password: password, roleLabel: ROLE_LABEL[role as (typeof ROLES)[number]] }, 201);
}
