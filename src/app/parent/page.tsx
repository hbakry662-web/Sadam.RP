import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { parentChildren } from '@/lib/queries';
import { PageHeader, Section, Card, Badge, Avatar, EmptyState, StatCard } from '@/components/ui';
import { fmtMoney } from '@/lib/utils';
import { currency } from '@/lib/queries';
import { Users, Wallet, Award, ClipboardList } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function ParentHome() {
  const user = await currentUser();
  if (!user || !user.parent_id) redirect('/login');
  const children = parentChildren(user.parent_id);
  const cur = currency();
  const outstanding = children.reduce((a, c) => a + Number(c.outstanding ?? 0), 0);
  const certificates = children.reduce((a, c) => a + Number(c.certificates ?? 0), 0);
  const absences = children.reduce((a, c) => a + Number(c.absences ?? 0), 0);
  const latest = query(
    `SELECT title, body, link, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 6`, [user.id]);
  return (
    <div>
      <PageHeader title={`أهلًا ${String(user.name).split(' ')[0]}`} subtitle="لوحة ولي الأمر — متابعة أبنائك في مؤسسة جيل القرآن" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="أبنائي المسجلون" value={children.length} icon={<Users size={17} />} />
        <StatCard label="مستحقات مالية" value={fmtMoney(outstanding, cur)} icon={<Wallet size={17} />} tone={outstanding ? 'gold' : 'green'} hint="فواتير غير مسددة" />
        <StatCard label="غياب آخر 30 يومًا" value={absences} icon={<ClipboardList size={17} />} tone={absences ? 'red' : 'green'} />
        <StatCard label="شهادات معتمدة" value={certificates} icon={<Award size={17} />} tone="gold" />
      </div>

      <Section title="أبنائي" actions={<Link href="/parent/children" className="text-xs font-bold text-brand-700 hover:underline">التفاصيل الكاملة</Link>}>
        {children.length ? (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {children.map((c) => (
              <Card key={String(c.id)}>
                <div className="flex items-center gap-3 mb-3">
                  <Avatar name={String(c.name)} size={10} />
                  <div className="min-w-0">
                    <Link href="/parent/progress" className="font-bold hover:text-brand-700 truncate block">{String(c.name)}</Link>
                    <div className="text-xs text-ink-400">{String(c.halaqa_name ?? 'بدون حلقة')} • {String(c.teacher_name ?? '—')}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  <Badge tone={Number(c.avg_assessment) >= 80 ? 'green' : 'gold'}>التقييم: {c.avg_assessment != null ? `${Math.round(Number(c.avg_assessment))}%` : '—'}</Badge>
                  <Badge tone={Number(c.absences) ? 'red' : 'green'}>غياب: {String(c.absences)}</Badge>
                  {Number(c.outstanding) > 0 && <Badge tone="gold">مستحق: {fmtMoney(Number(c.outstanding), cur)}</Badge>}
                </div>
                <div className="text-xs text-ink-400">الحلقة: {String(c.halaqa_name ?? '—')} • المستوى: {String(c.level_name ?? '—')}</div>
              </Card>
            ))}
          </div>
        ) : (
          <div className="card card-pad"><EmptyState title="لا أبناء مرتبطون بحسابك" hint="تواصل مع الإدارة لربط ملفات أبنائك بحسابك" /></div>
        )}
      </Section>

      <Section title="آخر التحديثات" actions={<Link href="/parent/notifications" className="text-xs font-bold text-brand-700 hover:underline">كل الإشعارات</Link>}>
        {latest.length ? (
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {latest.map((n, i) => (
              <li key={i} className="py-2.5 text-sm">
                <b>{String(n.title)}</b>
                <span className="text-ink-400 text-xs"> — {String(n.created_at)}</span>
                <p className="text-xs text-ink-500">{String(n.body)}</p>
              </li>
            ))}
          </ul>
        ) : <p className="py-6 text-center text-sm text-ink-400">لا إشعارات جديدة</p>}
      </Section>
    </div>
  );
}
