import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query, get } from '@/lib/db';
import { PageHeader, Section, Card, KV, Avatar, Badge } from '@/components/ui';
import { PasswordForm } from '@/components/password-form';
import { fmtDateShort, fmtDate, WEEKDAYS_AR } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function TeacherAccountPage() {
  const user = await currentUser();
  if (!user || !user.teacher_id) redirect('/login');
  const me = get<Record<string, unknown>>(
    `SELECT t.*, u.email, u.phone, u.name FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.id = ?`, [user.teacher_id]);
  const halaqat = query<{ id: number; name: string; meeting_days: string; start_time: string; student_count: number }>(
    `SELECT h.*, (SELECT COUNT(*) FROM halaqa_students hs WHERE hs.halaqa_id = h.id AND hs.status='active') student_count
     FROM halaqat h WHERE h.teacher_id = ? AND h.status='active'`, [user.teacher_id]);
  return (
    <div>
      <PageHeader title="حسابي" subtitle="بياناتك المهنية وكلمة المرور" />
      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-center gap-4 mb-4">
            <Avatar name={String(me?.name ?? user.name)} size={12} />
            <div>
              <div className="font-extrabold text-lg">{String(me?.name ?? user.name)}</div>
              <Badge tone="blue">معلم</Badge>
            </div>
          </div>
          <KV k="البريد الإلكتروني" v={<span dir="ltr">{String(me?.email ?? '')}</span>} />
          <KV k="الهاتف" v={<span dir="ltr">{String(me?.phone ?? '—')}</span>} />
          <KV k="التخصص" v={String(me?.specialization ?? '—')} />
          <KV k="تاريخ التعيين" v={me?.hire_date ? fmtDateShort(String(me.hire_date)) : '—'} />
          <KV k="الحالة" v={<Badge tone={me?.status === 'active' ? 'green' : 'gray'}>{me?.status === 'active' ? 'نشط' : 'غير نشط'}</Badge>} />
          <div className="mt-4">
            <h3 className="section-title mb-2">حلقاتي</h3>
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {halaqat.map((h) => {
                let days: number[] = [];
                try { days = JSON.parse(String(h.meeting_days)) as number[]; } catch {}
                return (
                  <li key={String(h.id)} className="flex items-center justify-between py-2 text-sm">
                    <span className="font-semibold">{String(h.name)}</span>
                    <span className="text-xs text-ink-400">{days.map((x) => WEEKDAYS_AR[x]).join('، ')} • <span dir="ltr">{String(h.start_time).slice(0, 5)}</span> • {String(h.student_count)} طالب</span>
                  </li>
                );
              })}
              {!halaqat.length && <li className="text-sm text-ink-400 py-2">لا حلقات مسندة</li>}
            </ul>
          </div>
        </Card>
        <div className="space-y-4">
          <Section title="تغيير كلمة المرور">
            <PasswordForm />
          </Section>
          <Section title="الأمان">
            <p className="text-xs text-ink-400 leading-relaxed">
              كلمات المرور مشفرة (bcrypt) ولا يمكن لأحد الاطلاع عليها. تسجيل الدخول مسجل في سجل العمليات مع الوقت والجهاز.
              في حال نسيان كلمة المرور تواصل مع إدارة المؤسسة لإعادة تعيينها.
            </p>
            <p className="text-xs text-ink-400 mt-2">تاريخ انضمامك للمنصة: {fmtDate(new Date().toISOString().slice(0, 10))}</p>
          </Section>
        </div>
      </div>
    </div>
  );
}
