import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { verifyPassword, createSession, setSessionCookie } from '@/lib/auth';
import { apiError, json } from '@/lib/api';
import { audit } from '@/lib/audit';
import { ROLE_LABEL, type Role } from '@/lib/rbac';

export async function POST(req: NextRequest) {
  const { email, password } = await req.json().catch(() => ({})) as { email?: string; password?: string };
  if (!email || !password) return apiError('يرجى إدخال البريد وكلمة المرور');
  const user = get<{ id: number; email: string; password_hash: string; name: string; role: Role; status: string }>(
    'SELECT id, email, password_hash, name, role, status FROM users WHERE email = ?', [String(email).trim().toLowerCase()]);
  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return apiError('البريد الإلكتروني أو كلمة المرور غير صحيحة', 401);
  }
  if (user.status !== 'active') return apiError('الحساب موقوف — تواصل مع الإدارة', 403);
  const token = createSession(user.id);
  await setSessionCookie(token);
  audit({ id: user.id, role: user.role }, 'auth.login', 'user', user.id);
  // توجيه حسب الدور
  const home = user.role === 'teacher' ? '/teacher' : user.role === 'student' ? '/student' : user.role === 'parent' ? '/parent' : '/staff';
  // الرمز يعيد للعميل فقط ليُستخدم في مسار الاستبدال إذا حجب المتصفح كوكيز المعاينة (iframe)
  return json({ ok: true, redirect: home, name: user.name, role: user.role, roleLabel: ROLE_LABEL[user.role], token });
}
