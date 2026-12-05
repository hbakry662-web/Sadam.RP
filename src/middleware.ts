import { NextRequest, NextResponse } from 'next/server';

/* حماية أولية على مستوى الحواف: منع الوصول لمناطق الأدوار بلا جلسة،
   وتحويل المسجلين بعيدًا عن صفحة الدخول. التحقق الكامل من الدور والصلاحيات
   يتم على الخادم داخل layouts/pages/APIs (دفاع متعدد الطبقات). */
const SESSION_COOKIE = 'jeel_session';
const AREAS = ['/staff', '/teacher', '/student', '/parent'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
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
  matcher: ['/staff', '/staff/:path*', '/teacher', '/teacher/:path*', '/student', '/student/:path*', '/parent', '/parent/:path*', '/login'],
};
