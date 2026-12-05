'use client';
import { useEffect } from 'react';

/* جسر جلسة بلا كوكيز: يخزن رمز الجلسة محليًا ويعترض fetch ليعطّه تلقائيًا:
   - طلبات /api/* عبر ترويسة x-session-token (يردّها currentUser كبديل للكوكي)
   - تنقلات الصفحات (RSC) عبر ?_t= (الوسيط middleware يحوله لكوكي طلب) */
const KEY = 'jeel_t';
const TOKEN_RE = /^[a-f0-9]{64}$/;

export function TokenBridge() {
  useEffect(() => {
    // التقاط الرمز من العنوان عند أول دخول بعد تسجيل الدخول
    try {
      const sp = new URLSearchParams(window.location.search);
      const t = sp.get('_t');
      if (t && TOKEN_RE.test(t)) {
        sessionStorage.setItem(KEY, t);
        try { localStorage.setItem(KEY, t); } catch {}
        sp.delete('_t');
        const rest = sp.toString();
        window.history.replaceState(null, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash);
      }
    } catch { /* تخزين غير متاح */ }

    const w = window as unknown as { __jeelFetchPatched?: boolean };
    if (w.__jeelFetchPatched) return;
    w.__jeelFetchPatched = true;

    const orig = window.fetch.bind(window);
    const getToken = (): string | null => {
      try {
        return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
      } catch { return null; }
    };

    window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const tok = getToken();
      if (!tok) return orig(input, init);
      try {
        const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        const abs = new URL(raw, window.location.origin);
        if (abs.origin !== window.location.origin) return orig(input, init);

        if (abs.pathname.startsWith('/api/')) {
          const headers = new Headers(init?.headers ?? undefined);
          if (input instanceof Request) input.headers.forEach((v, k) => { if (!headers.has(k)) headers.set(k, v); });
          if (!headers.has('x-session-token')) headers.set('x-session-token', tok);
          const nextInit: RequestInit = { ...init, headers };
          return orig(input instanceof Request ? new Request(input, { headers }) : input, nextInit);
        }

        if (!abs.searchParams.has('_t')) abs.searchParams.set('_t', tok);
        if (typeof input === 'string' || input instanceof URL) return orig(abs.toString(), init);
        return orig(new Request(abs.toString(), input), init);
      } catch {
        return orig(input, init);
      }
    };
  }, []);

  return null;
}
