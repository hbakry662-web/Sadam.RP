'use client';
import { useState } from 'react';
import { BadgeCheck, Ban, Loader2, Search } from 'lucide-react';
import { fmtDate } from '@/lib/utils';

type Result = { found: boolean; status?: string; title?: string; student_name?: string; issued_at?: string; certificate_number?: string; revoked_reason?: string };

export function VerifyClient({ initialCode }: { initialCode: string }) {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const check = async (c?: string) => {
    const codeToCheck = (c ?? code).trim();
    if (!codeToCheck) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch(`/api/verify?code=${encodeURIComponent(codeToCheck)}`);
      setResult(await res.json());
    } catch { setResult({ found: false }); }
    finally { setLoading(false); }
  };

  return (
    <div className="card card-pad">
      <div className="flex gap-2">
        <input className="input font-mono" dir="ltr" placeholder="JQ-XXXXXXXX" value={code}
          onChange={(e) => { setCode(e.target.value); }} onKeyDown={(e) => e.key === 'Enter' && check()} />
        <button className="btn-primary shrink-0" onClick={() => check()} disabled={loading}>
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} تحقق
        </button>
      </div>
      {searched && result && (
        <div className={`mt-5 rounded-2xl border p-5 fade-in ${result.found && result.status === 'issued' ? 'border-ok-500/40 bg-ok-50 dark:bg-ok-500/10' : result.found && result.status === 'revoked' ? 'border-danger-500/40 bg-danger-50 dark:bg-danger-500/10' : 'border-ink-200 dark:border-ink-600 bg-ink-50 dark:bg-ink-800'}`}>
          {result.found && result.status === 'issued' && (
            <div className="flex items-start gap-3">
              <BadgeCheck className="text-ok-600 shrink-0 mt-0.5" size={24} />
              <div>
                <div className="font-bold text-ok-600">شهادة صحيحة وتمت اعتمادها رسميًا ✓</div>
                <dl className="mt-3 space-y-1.5 text-sm">
                  <div><span className="text-ink-400">الشهادة:</span> <b>{result.title}</b></div>
                  <div><span className="text-ink-400">الطالب:</span> <b>{result.student_name}</b></div>
                  <div><span className="text-ink-400">تاريخ الإصدار:</span> {fmtDate(result.issued_at)}</div>
                  <div><span className="text-ink-400">رقم الشهادة:</span> <span dir="ltr" className="font-mono">{result.certificate_number}</span></div>
                </dl>
              </div>
            </div>
          )}
          {result.found && result.status === 'revoked' && (
            <div className="flex items-start gap-3">
              <Ban className="text-danger-600 shrink-0 mt-0.5" size={24} />
              <div>
                <div className="font-bold text-danger-600">تم إلغاء هذه الشهادة</div>
                {result.revoked_reason && <p className="text-sm text-ink-500 mt-1">السبب: {result.revoked_reason}</p>}
                <div className="text-sm mt-2">الشهادة: <b>{result.title}</b></div>
              </div>
            </div>
          )}
          {!result.found && (
            <div className="flex items-start gap-3">
              <Ban className="text-ink-400 shrink-0 mt-0.5" size={24} />
              <div>
                <div className="font-bold text-ink-700 dark:text-ink-200">لم يتم العثور على شهادة بهذا الرقم</div>
                <p className="text-sm text-ink-500 mt-1">تأكد من صحة الرقم أو تواصل مع الإدارة.</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
