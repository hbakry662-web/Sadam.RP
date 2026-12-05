import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { get, query } from '@/lib/db';
import { PageHeader, Section, Card, KV, Avatar, Badge } from '@/components/ui';
import { PasswordForm } from '@/components/password-form';

export const dynamic = 'force-dynamic';

export default async function ParentAccountPage() {
  const user = await currentUser();
  if (!user || !user.parent_id) redirect('/login');
  const me = get<Record<string, unknown>>('SELECT u.name, u.email, u.phone, p.relation FROM parents p JOIN users u ON u.id = p.user_id WHERE p.id = ?', [user.parent_id]);
  const children = query<{ name: string; student_number: string }>(
    `SELECT u.name, s.student_number FROM student_parents sp JOIN students s ON s.id = sp.student_id JOIN users u ON u.id = s.user_id
     WHERE sp.parent_id = ?`, [user.parent_id]);
  return (
    <div>
      <PageHeader title="حسابي" subtitle="بياناتك كولي أمر والأبناء المرتبطون بحسابك" />
      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-center gap-4 mb-4">
            <Avatar name={String(me?.name ?? user.name)} size={12} />
            <div>
              <div className="font-extrabold text-lg">{String(me?.name ?? user.name)}</div>
              <Badge tone="blue">ولي أمر {me?.relation ? `— ${String(me.relation)}` : ''}</Badge>
            </div>
          </div>
          <KV k="البريد الإلكتروني" v={<span dir="ltr">{String(me?.email ?? '')}</span>} />
          <KV k="الهاتف" v={<span dir="ltr">{String(me?.phone ?? '—')}</span>} />
          <div className="mt-3">
            <h3 className="section-title mb-2">الأبناء المرتبطون ({children.length})</h3>
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {children.map((c, i) => (
                <li key={i} className="py-2 text-sm flex items-center justify-between">
                  <span><b>{String(c.name)}</b></span>
                  <span className="text-xs text-ink-400" dir="ltr">{String(c.student_number)}</span>
                </li>
              ))}
              {!children.length && <li className="text-sm text-ink-400 py-2">لا أبناء مرتبطون — تواصل مع الإدارة</li>}
            </ul>
          </div>
        </Card>
        <div className="space-y-4">
          <Section title="تغيير كلمة المرور">
            <PasswordForm />
          </Section>
          <Section title="الخصوصية">
            <p className="text-xs text-ink-400 leading-relaxed">
              ترى في هذه اللوحة بيانات أبنائك فقط. تسجيلات التسميع محمية ولا تُنشر خارج المنصة، وبيانات الأبناء الشخصية تُستخدم لأغراض تعليمية وإدارية فقط وفق سياسة المؤسسة.
            </p>
          </Section>
        </div>
      </div>
    </div>
  );
}
