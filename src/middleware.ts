import { NextRequest, NextResponse } from 'next/server';

/* حماية أولية على مستوى الحواف:
   1) وضع جلسة بلا كوكيز — `?_t=<token>` في العنوان يتحول لكوكي طلب يراه الخادم (مفيد داخل iframes المعاينة التي تحجب كوكيز الطرف الثالث).
   2) منع الوصول لمناطق الأدوار بلا جلسة، وتحويل المسجلين بعيدًا عن صفحة الدخول.
   التحقق الكامل من الدور والصلاحيات يتم على الخادم داخل layouts/pages/APIs. */
const SESSION_COOKIE = 'jeel_session';
const AREAS = ['/staff', '/teacher', '/student', '/parent'];
const TOKEN_RE = /^[a-f0-9]{64}$/;

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const t = req.nextUrl.searchParams.get('_t');

  // جلسة عبر العنوان: حقنها ككوكي طلب ليراه كل server component في نفس الطلب
  if (t && TOKEN_RE.test(t)) {
    try {
      req.cookies.set(SESSION_COOKIE, t);
      const res = NextResponse.next({ request: { headers: req.headers } });
      res.headers.set('Cache-Control', 'no-store');
      return res;
    } catch { /* تابع بالمسار العادي */ }
  }

  const hasSession = !!req.cookies.get(SESSION_COOKIE)?.value;

  if (!hasSession && AREAS.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  if (hasSession && pathname === '/login') {
    const url = req.nextUrl.clone();
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/staff', '/staff/:path*', '/teacher', '/teacher/:path*', '/student', '/student/:path*', '/parent', '/parent/:path*', '/login'],
};
