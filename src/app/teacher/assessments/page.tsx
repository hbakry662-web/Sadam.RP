import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { PageHeader, Section, Badge, Progress, EmptyState, StatCard } from '@/components/ui';
import { fmtDateShort, ASSESS_PERIODS } from '@/lib/utils';
import { ClipboardList } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function TeacherAssessmentsPage() {
  const user = await currentUser();
  if (!user || !user.teacher_id) redirect('/login');
  const rows = query(
    `SELECT pa.*, u.name as student_name, s.id as sid FROM periodic_assessments pa
     JOIN students s ON s.id = pa.student_id JOIN users u ON u.id = s.user_id
     WHERE pa.teacher_id = ? AND pa.status != 'draft' ORDER BY pa.period_end DESC LIMIT 100`, [user.teacher_id]);
  const approved = rows.filter((r) => r.status === 'reviewed');
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + Number(r.overall_score), 0) / rows.length) : 0;
  return (
    <div>
      <PageHeader title="تقييماتي الدورية" subtitle="سجل التقييمات التي أنشأتها لطلابك وحالة اعتمادها من المشرف الأكاديمي" />
      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard label="إجمالي التقييمات" value={rows.length} icon={<ClipboardList size={17} />} />
        <StatCard label="معتمدة من المشرف" value={approved.length} tone="green" />
        <StatCard label="متوسط نتائج طلابك" value={`${avg}%`} tone={avg >= 80 ? 'green' : avg >= 60 ? 'gold' : 'red'} />
      </div>
      <Section title="سجل التقييمات">
        {rows.length ? (
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {rows.map((a) => (
              <li key={String(a.id)} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <Link href={`/teacher/students/${a.sid}`} className="font-bold text-sm hover:text-brand-700">{String(a.student_name)}</Link>
                  <div className="text-xs text-ink-400">{ASSESS_PERIODS[String(a.period_type)]} • {fmtDateShort(String(a.period_start))} → {fmtDateShort(String(a.period_end))}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 w-40"><Progress value={Number(a.overall_score)} tone={Number(a.overall_score) >= 80 ? 'green' : Number(a.overall_score) >= 60 ? 'gold' : 'red'} /><b className="text-xs">{Math.round(Number(a.overall_score))}%</b></div>
                  <Badge tone={a.status === 'reviewed' ? 'green' : 'gold'}>{a.status === 'reviewed' ? 'معتمد' : 'بانتظار الاعتماد'}</Badge>
                </div>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="لا توجد تقييمات بعد" hint="أضف تقييمًا دوريًا من صفحة ملف الطالب" />}
      </Section>
    </div>
  );
}
