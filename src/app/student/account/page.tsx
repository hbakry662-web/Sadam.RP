import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query, get } from '@/lib/db';
import { PageHeader, Section, Card, KV, Avatar, Badge } from '@/components/ui';
import { PasswordForm } from '@/components/password-form';
import { fmtDateShort } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function StudentAccountPage() {
  const user = await currentUser();
  if (!user || !user.student_id) redirect('/login');
  const me = get<Record<string, unknown>>(
    `SELECT s.*, u.name, u.email, u.phone, b.name as branch_name, l.name as level_name
     FROM students s JOIN users u ON u.id = s.user_id
     LEFT JOIN branches b ON b.id = s.branch_id LEFT JOIN levels l ON l.id = s.level_id WHERE s.id = ?`, [user.student_id]);
  const parents = query(
    `SELECT u.name, u.phone, p.relation FROM student_parents sp JOIN parents p ON p.id = sp.parent_id JOIN users u ON u.id = p.user_id
     WHERE sp.student_id = ?`, [user.student_id]);
  const halaqa = query(
    `SELECT h.name, h.type, u.name as teacher_name FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id
     LEFT JOIN teachers t ON t.id = h.teacher_id LEFT JOIN users u ON u.id = t.user_id
     WHERE hs.student_id = ? AND hs.status='active'`, [user.student_id]);
  return (
    <div>
      <PageHeader title="حسابي" subtitle="بياناتك الشخصية وبيانات حلقتك" />
      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-center gap-4 mb-4">
            <Avatar name={String(me?.name ?? user.name)} size={12} />
            <div>
              <div className="font-extrabold text-lg">{String(me?.name ?? user.name)}</div>
              <Badge tone="blue">طالب — {String(me?.student_number)}</Badge>
            </div>
          </div>
          <KV k="البريد الإلكتروني" v={<span dir="ltr">{String(me?.email ?? '')}</span>} />
          <KV k="الهاتف" v={<span dir="ltr">{String(me?.phone ?? '—')}</span>} />
          <KV k="المستوى" v={String(me?.level_name ?? '—')} />
          <KV k="مستوى الحفظ" v={String(me?.memorization_level ?? '—')} />
          <KV k="الفرع" v={String(me?.branch_name ?? '—')} />
          <KV k="تاريخ الانضمام" v={me?.join_date ? fmtDateShort(String(me.join_date)) : '—'} />
          {halaqa[0] && (
            <div className="mt-3 rounded-xl bg-brand-50/60 dark:bg-brand-900/20 p-3 text-sm">
              <b>حلقتي:</b> {String(halaqa[0].name)} — معلمي: {String(halaqa[0].teacher_name ?? '—')}
            </div>
          )}
        </Card>
        <div className="space-y-4">
          <Section title="ولي الأمر / الأوصياء">
            {parents.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {parents.map((p, i) => (
                  <li key={i} className="flex items-center justify-between py-2.5 text-sm">
                    <span><b>{String(p.name)}</b> {p.relation ? <span className="text-xs text-ink-400">({String(p.relation)})</span> : null}</span>
                    <span dir="ltr" className="text-xs text-ink-400">{String(p.phone ?? '—')}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-400">لا يوجد ولي مسجل مرتبط بحسابك</p>}
          </Section>
          <Section title="تغيير كلمة المرور">
            <PasswordForm />
          </Section>
        </div>
      </div>
    </div>
  );
}
