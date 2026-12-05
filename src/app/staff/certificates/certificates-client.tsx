'use client';
import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { Loader2, RefreshCw, Award, Ban, Printer, Ban as RevokeIcon } from 'lucide-react';
import { Modal, Tabs, Tab } from '@/components/client-ui';
import { DataTable, type Column } from '@/components/data-table';
import { useToast } from '@/components/toast';
import { Badge, EmptyState } from '@/components/ui';
import { fmtDateShort, CERT_TYPES, APPLICATION_STATUS } from '@/lib/utils';
import QRCode from 'qrcode';

type Row = Record<string, unknown>;

export function CertificatesClient({ students, myStudents, templates, role, canApprove, canIssue, canRequest, canRevoke }: {
  students: Array<{ id: number; name: string }>; myStudents: Array<{ id: number; name: string }>;
  templates: Array<{ id: number; name: string; cert_type: string; title_ar: string }>;
  role: string; canApprove: boolean; canIssue: boolean; canRequest: boolean; canRevoke: boolean;
}) {
  const [requests, setRequests] = useState<Row[]>([]);
  const [issued, setIssued] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestOpen, setRequestOpen] = useState(false);
  const [viewCert, setViewCert] = useState<Row | null>(null);
  const [qr, setQr] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const { push } = useToast();
  const targetStudents = role === 'teacher' ? myStudents : students;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [r1, r2] = await Promise.all([fetch('/api/certificates/requests'), fetch('/api/certificates/issued')]);
      const d1 = await r1.json(); const d2 = await r2.json();
      if (r1.ok) setRequests(d1.rows ?? []);
      if (r2.ok) setIssued(d2.rows ?? []);
    } catch { push('error', 'فشل تحميل الشهادات'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('student')) setRequestOpen(true);
  }, []);

  useEffect(() => {
    if (viewCert) {
      const url = `${window.location.origin}/verify?code=${encodeURIComponent(String(viewCert.code))}`;
      QRCode.toDataURL(url, { width: 180, margin: 1, color: { dark: '#145C43', light: '#FFFFFF' } }).then(setQr).catch(() => setQr(''));
    }
  }, [viewCert]);

  const submitRequest = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch('/api/certificates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تم إرسال طلب الشهادة بانتظار الاعتماد');
      setRequestOpen(false);
      load();
    } finally { setBusy(false); }
  };

  const decide = async (id: number, decision: 'approve' | 'reject') => {
    setBusy(true);
    try {
      const res = await fetch(`/api/certificates/requests/${id}/decide`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ decision }) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', decision === 'approve' ? `تم الاعتماد والإصدار — رقم الشهادة ${data.number}` : 'تم رفض الطلب');
      load();
    } finally { setBusy(false); }
  };

  const revoke = async (id: number) => {
    const reason = window.prompt('سبب إلغاء الشهادة (سيُسجل في سجل التدقيق):');
    if (!reason) return;
    const res = await fetch(`/api/certificates/${id}/revoke`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason }) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); return; }
    push('success', 'تم إلغاء الشهادة');
    load();
  };

  const reqCols: Column<Row>[] = [
    { key: 'student_name', label: 'الطالب', render: (r) => <b>{String(r.student_name)}</b> },
    { key: 'cert_type', label: 'نوع الشهادة', render: (r) => CERT_TYPES[String(r.cert_type)] ?? String(r.cert_type) },
    { key: 'reason', label: 'السبب', hideOnMobile: true, render: (r) => String(r.reason ?? '').slice(0, 60) || '—' },
    { key: 'requester_name', label: 'مقدم الطلب', hideOnMobile: true, render: (r) => String(r.requester_name ?? '—') },
    { key: 'created_at', label: 'التاريخ', hideOnMobile: true, render: (r) => fmtDateShort(String(r.created_at)) },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'pending' ? 'gold' : r.status === 'approved' ? 'green' : 'red'}>{r.status === 'pending' ? 'بانتظار الاعتماد' : r.status === 'approved' ? 'معتمد' : 'مرفوض'}</Badge> },
  ];

  const certCols: Column<Row>[] = [
    { key: 'certificate_number', label: 'رقم الشهادة', render: (r) => <span className="font-mono text-xs" dir="ltr">{String(r.certificate_number)}</span> },
    { key: 'student_name', label: 'الطالب', render: (r) => <b>{String(r.student_name)}</b> },
    { key: 'title', label: 'الشهادة', render: (r) => String(r.title) },
    { key: 'issued_at', label: 'الإصدار', hideOnMobile: true, render: (r) => fmtDateShort(String(r.issued_at)) },
    { key: 'approved_by_name', label: 'المعتمِد', hideOnMobile: true, render: (r) => String(r.approved_by_name ?? '—') },
    { key: 'verifications', label: 'مرات التحقق', hideOnMobile: true },
    { key: 'status', label: 'الحالة', render: (r) => <Badge tone={r.status === 'issued' ? 'green' : 'red'}>{r.status === 'issued' ? 'صادرة' : 'ملغاة'}</Badge> },
  ];

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  return (
    <>
      <Tabs tabs={[{ key: 'requests', label: `الطلبات (${requests.filter((r) => r.status === 'pending').length})` }, { key: 'issued', label: `الشهادات الصادرة (${issued.filter((c) => c.status === 'issued').length})` }]}>
        <Tab tabKey="requests">
          <div className="flex flex-wrap gap-2 mb-4 no-print">
            <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
            <div className="flex-1" />
            {(canRequest || canIssue) && <button className="btn-primary btn-sm" onClick={() => setRequestOpen(true)}><Award size={14} /> ترشيح طالب لشهادة</button>}
          </div>
          <DataTable columns={reqCols} rows={requests} searchKeys={['student_name']} exportName="certificate-requests"
            emptyTitle="لا توجد طلبات شهادات"
            actions={(r) => r.status === 'pending' && (canApprove || canIssue) ? (
              <div className="flex gap-1">
                <button className="btn-primary btn-sm" disabled={busy} onClick={() => void decide(Number(r.id), 'approve')}>اعتماد وإصدار</button>
                <button className="btn-outline btn-sm !text-danger-600" disabled={busy} onClick={() => void decide(Number(r.id), 'reject')}>رفض</button>
              </div>
            ) : null} />
        </Tab>
        <Tab tabKey="issued">
          <DataTable columns={certCols} rows={issued} searchKeys={['student_name', 'certificate_number']} exportName="certificates"
            emptyTitle="لا توجد شهادات صادرة"
            actions={(r) => (
              <div className="flex gap-1">
                <button className="btn-outline btn-sm" onClick={() => setViewCert(r)}>عرض</button>
                {r.status === 'issued' && canRevoke && (
                  <button className="btn-icon !h-8 !w-8 text-danger-500" title="إلغاء الشهادة" onClick={() => void revoke(Number(r.id))}><RevokeIcon size={14} /></button>
                )}
              </div>
            )} />
        </Tab>
      </Tabs>

      {/* ترشيح طالب */}
      <Modal open={requestOpen} onClose={() => setRequestOpen(false)} title="ترشيح طالب لإصدار شهادة">
        <form onSubmit={submitRequest} className="space-y-4">
          <div><label className="label">الطالب *</label>
            <select name="student_id" className="select" required defaultValue={new URLSearchParams(window.location.search).get('student') ?? ''}>
              <option value="">— اختر —</option>{targetStudents.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div><label className="label">نوع الشهادة *</label>
            <select name="cert_type" className="select" required>
              <option value="">— اختر —</option>
              {Object.entries(CERT_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div><label className="label">القالب</label>
            <select name="template_id" className="select">
              <option value="">افتراضي</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div><label className="label">الإنجاز / السبب *</label><textarea name="reason" className="input" rows={3} required placeholder="مثال: أتم حفظ سورة الملك كاملة واجتاز الاختبار بتقدير ممتاز" /></div>
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setRequestOpen(false)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} إرسال الطلب</button>
          </div>
          <p className="text-xs text-ink-400">لا تُصدر الشهادة تلقائيًا — تمر بآلية تحقق: فحص شروط الاستحقاق (التقييم الدوري والترشيح) ثم اعتماد المشرف/الإدارة وفق نوع الشهادة.</p>
        </form>
      </Modal>

      {/* عرض شهادة */}
      <Modal open={!!viewCert} onClose={() => setViewCert(null)} title="عرض الشهادة" wide>
        {viewCert && (
          <div className="text-center">
            <div id="cert-print" className="relative mx-auto max-w-2xl border-4 border-double border-gold-500 rounded-2xl bg-white text-ink-900 p-8 overflow-hidden">
              <div className="absolute inset-3 border border-gold-500/50 rounded-xl pointer-events-none" />
              <div className="flex items-center justify-center gap-3">
                <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-700 text-gold-400 text-2xl font-black">ق</span>
                <div className="text-start">
                  <div className="text-xl font-extrabold">جيل القرآن</div>
                  <div className="text-[10px] text-ink-400">Jeel Al-Quran — «جيل يتلو القرآن، ويتعلمه، ويعمل به»</div>
                </div>
              </div>
              <div className="mt-6 text-3xl font-quran font-bold text-brand-800">{String(viewCert.title)}</div>
              <div className="mt-4 text-sm text-ink-500">تشهد مؤسسة جيل القرآن بأن الطالب/ة</div>
              <div className="mt-1 text-2xl font-extrabold text-brand-800">{String(viewCert.student_name)}</div>
              <div className="mt-3 text-sm text-ink-600 max-w-md mx-auto">{String(viewCert.achievement_summary ?? '')}</div>
              <div className="mt-6 flex items-end justify-between text-xs">
                <div className="text-start">
                  <div>تاريخ الإصدار: <b>{fmtDateShort(String(viewCert.issued_at))}</b></div>
                  <div>رقم الشهادة: <b dir="ltr" className="font-mono">{String(viewCert.certificate_number)}</b></div>
                  <div>المعتمِد: <b>{String(viewCert.approved_by_name ?? '—')}</b></div>
                </div>
                <div className="text-center">
                  {qr && <Image src={qr} alt="QR" width={90} height={90} unoptimized className="mx-auto" />}
                  <div className="text-[9px] text-ink-400 mt-1">امسح للتحقق</div>
                </div>
              </div>
            </div>
            <div className="mt-4 flex justify-center gap-2 no-print">
              <button className="btn-primary" onClick={() => window.print()}><Printer size={15} /> طباعة / PDF</button>
              <a href={`/verify?code=${encodeURIComponent(String(viewCert.code))}`} target="_blank" className="btn-outline">صفحة التحقق العامة ↗</a>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
