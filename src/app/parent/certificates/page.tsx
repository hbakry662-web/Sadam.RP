import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { PageHeader, Badge, EmptyState } from '@/components/ui';
import { fmtDateShort, CERT_TYPES } from '@/lib/utils';
import { Award } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function ParentCertificatesPage() {
  const user = await currentUser();
  if (!user || !user.parent_id) redirect('/login');
  const rows = query(
    `SELECT c.*, u.name as student_name, u2.name as issued_by_name FROM certificates c
     JOIN students s ON s.id = c.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN users u2 ON u2.id = c.issued_by
     WHERE c.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)
     ORDER BY c.issued_at DESC`, [user.parent_id]);
  return (
    <div>
      <PageHeader title="شهادات الأبناء" subtitle="شهادات أبنائك الإلكترونية المعتمدة مع رابط تحقق عام برقم ورمز QR" />
      <div className="card card-pad">
        {rows.length ? (
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {rows.map((c) => (
              <li key={String(c.id)} className="py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Award size={18} className="text-gold-600" />
                    <b>{String(c.title)}</b>
                    <span className="text-xs text-ink-400">— {String(c.student_name)}</span>
                  </div>
                  <div className="text-xs text-ink-400 mt-1">{CERT_TYPES[String(c.cert_type)] ?? String(c.cert_type)} • {fmtDateShort(String(c.issued_at))} • رقم: <span dir="ltr">{String(c.certificate_number)}</span></div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={c.status === 'issued' ? 'green' : c.status === 'revoked' ? 'red' : 'gold'}>
                    {c.status === 'issued' ? 'معتمدة' : c.status === 'revoked' ? 'ملغاة' : 'قيد الاعتماد'}
                  </Badge>
                  {c.status === 'issued' && <Link href={`/verify?code=${c.code}`} target="_blank" className="btn-outline btn-sm">تحقق ↗</Link>}
                </div>
              </li>
            ))}
          </ul>
        ) : <EmptyState icon={<Award size={24} />} title="لا شهادات بعد" />}
      </div>
    </div>
  );
}
