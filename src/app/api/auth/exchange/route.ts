import { NextRequest, NextResponse } from 'next/server';
import { get, run } from '@/lib/db';
import { createSession, setSessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** مسار استبدال الرمز بجلسة كوكيز — لفتح اللوحة في تبويب علوي عندما يحجب المتصفح كوكيز iframe.
    يتحقق من رمز جلسة صالح، ينشئ جلسة جديدة للمستخدم نفسه، ويعيد التوجيه لمسار داخلي آمن فقط. */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('t') ?? '';
  const r = req.nextUrl.searchParams.get('r') ?? '/';
  if (!token) return NextResponse.redirect(new URL('/login?blocked=1', req.url));
  const session = get<{ user_id: number; expires_at: string }>('SELECT user_id, expires_at FROM sessions WHERE token = ?', [token]);
  if (!session || new Date(session.expires_at + 'Z').getTime() < Date.now()) {
    return NextResponse.redirect(new URL('/login?blocked=1&expired=1', req.url));
  }
  if (!r.startsWith('/') || r.startsWith('//')) return NextResponse.redirect(new URL('/login?blocked=1', req.url));
  const user = get<{ role: string }>('SELECT role FROM users WHERE id = ?', [session.user_id]);
  const home = user?.role === 'teacher' ? '/teacher' : user?.role === 'student' ? '/student' : user?.role === 'parent' ? '/parent' : '/staff';
  const dest = r === '/' ? home : r;

  const fresh = createSession(session.user_id);
  run('DELETE FROM sessions WHERE token = ?', [token]); // الرمز في الرابط يُستهلك مرة واحدة
  const res = NextResponse.redirect(new URL(dest, req.url));
  const cookieName = 'jeel_session';
  const maxAge = 7 * 86400;
  const attrs = process.env.NODE_ENV === 'production'
    ? `HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=${maxAge}; Path=/`
    : `HttpOnly; SameSite=Lax; Max-Age=${maxAge}; Path=/`;
  res.headers.append('set-cookie', `${cookieName}=${fresh}; ${attrs}`);
  return res;
}
