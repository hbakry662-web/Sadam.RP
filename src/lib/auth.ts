import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { get, run, query } from './db';
import type { Role } from './rbac';

const SESSION_COOKIE = 'jeel_session';
const SESSION_DAYS = 7;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}
export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [, salt, hash] = stored.split(':');
    if (!salt || !hash) return false;
    const test = scryptSync(password, salt, 64);
    const orig = Buffer.from(hash, 'hex');
    return test.length === orig.length && timingSafeEqual(test, orig);
  } catch { return false; }
}

export type SessionUser = {
  id: number; email: string; name: string; role: Role; phone: string | null;
  branch_id: number | null; status: string;
  student_id?: number; teacher_id?: number; parent_id?: number;
};

export async function currentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  let token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    // وضع بديل داخل iframes المعاينة التي تحجب الكوكيز: ترويسة x-session-token (APIs)
    try { token = (await headers()).get('x-session-token') ?? undefined; } catch { /* غير متاح في هذا السياق */ }
  }
  if (!token) return null;
  return userByToken(token);
}

export function userByToken(token: string): SessionUser | null {
  const row = get<{ user_id: number; expires_at: string; role: Role; status: string }>(
    `SELECT s.user_id, s.expires_at, u.role, u.status FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`, [token]
  );
  if (!row) return null;
  if (new Date(row.expires_at + 'Z').getTime() < Date.now()) { run('DELETE FROM sessions WHERE token = ?', [token]); return null; }
  if (row.status !== 'active') return null;
  const u = get<{ id: number; email: string; name: string; role: Role; phone: string | null; branch_id: number | null }>(
    'SELECT id, email, name, role, phone, branch_id FROM users WHERE id = ?', [row.user_id]
  );
  if (!u) return null;
  const out: SessionUser = { ...u, status: 'active' };
  if (u.role === 'student') {
    const s = get<{ id: number }>('SELECT id FROM students WHERE user_id = ?', [u.id]);
    if (s) out.student_id = s.id;
  }
  if (u.role === 'teacher') {
    const t = get<{ id: number }>('SELECT id FROM teachers WHERE user_id = ?', [u.id]);
    if (t) out.teacher_id = t.id;
  }
  if (u.role === 'parent') {
    const p = get<{ id: number }>('SELECT id FROM parents WHERE user_id = ?', [u.id]);
    if (p) out.parent_id = p.id;
  }
  return out;
}

export function createSession(userId: number): string {
  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString().replace('T', ' ').slice(0, 19);
  run('INSERT INTO sessions(token, user_id, expires_at) VALUES(?, ?, ?)', [token, userId, expires]);
  run('UPDATE users SET last_login_at = datetime(\'now\') WHERE id = ?', [userId]);
  return token;
}

export async function setSessionCookie(token: string) {
  const store = await cookies();
  if (process.env.NODE_ENV === 'production') {
    // SameSite=None + Partitioned (CHIPS): يجعل الجلسة تعمل داخل iframe المعاينة (سياق طرف ثالث) عبر https
    store.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'none', secure: true, partitioned: true, maxAge: SESSION_DAYS * 86400, path: '/' });
  } else {
    store.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', maxAge: SESSION_DAYS * 86400, path: '/' });
  }
}
export async function clearSessionCookie() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) run('DELETE FROM sessions WHERE token = ?', [token]);
  store.delete(SESSION_COOKIE);
}

export function sessionsOf(userId: number) {
  return query('SELECT id, created_at, expires_at FROM sessions WHERE user_id = ?', [userId]);
}
