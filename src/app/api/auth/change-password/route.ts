import { NextRequest } from 'next/server';
import { currentUser, hashPassword, verifyPassword } from '@/lib/auth';
import { get, run } from '@/lib/db';
import { apiError, json } from '@/lib/api';
import { audit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const { current, next } = await req.json().catch(() => ({})) as { current?: string; next?: string };
  if (!next || String(next).length < 8) return apiError('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل');
  const row = get<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', [user.id]);
  if (!row || !verifyPassword(String(current ?? ''), row.password_hash)) return apiError('كلمة المرور الحالية غير صحيحة');
  run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(String(next)), user.id]);
  audit(user, 'auth.change_password', 'user', user.id);
  return json({ ok: true });
}
