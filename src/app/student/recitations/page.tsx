import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { PageHeader, Section, Badge, EmptyState, Progress } from '@/components/ui';
import { MyRecitations } from './my-recitations';
import { fmtDateShort } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function StudentRecitationsPage() {
  const user = await currentUser();
  if (!user || !user.student_id) redirect('/login');
  const sid = user.student_id;
  const plans = query(`SELECT * FROM memorization_plans WHERE student_id = ? ORDER BY id DESC`, [sid]);
  const revisions = query(`SELECT * FROM revision_records WHERE student_id = ? ORDER BY last_date DESC LIMIT 12`, [sid]);
  const feedback = query(
    `SELECT tf.*, u.name as teacher_name FROM teacher_feedback tf LEFT JOIN users u ON u.id = tf.teacher_id
     WHERE tf.student_id = ? ORDER BY tf.created_at DESC LIMIT 12`, [sid]);
  return (
    <div>
      <PageHeader title="تسميعي" subtitle="سجّل تسميعك وحمّله لمعلمك، وتابع تقييماته وخطط الحفظ وسجل المراجعة" />
      <div className="space-y-4">
        <MyRecitations />
        <Section title="خطط الحفظ من معلمك">
          {plans.length ? (
            <ul className="space-y-3">
              {plans.map((p) => (
                <li key={String(p.id)} className="rounded-xl border border-ink-100 dark:border-ink-700 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <b>سورة رقم {String(p.surah)} — الآيات {String(p.from_ayah)} إلى {String(p.to_ayah)}</b>
                    <Badge tone={p.status === 'completed' ? 'green' : p.status === 'cancelled' ? 'gray' : 'blue'}>{p.status === 'completed' ? 'مكتملة' : p.status === 'cancelled' ? 'ملغاة' : 'قيد التنفيذ'}</Badge>
                  </div>
                  <div className="mt-2 flex items-center gap-3"><Progress value={Number(p.progress_percent)} /><span className="text-xs font-bold">{Number(p.progress_percent)}%</span></div>
                  {p.notes && <p className="text-xs text-ink-400 mt-1">{String(p.notes)}</p>}
                </li>
              ))}
            </ul>
          ) : <EmptyState title="لا توجد خطط حفظ بعد" />}
        </Section>
        <Section title="سجل المراجعة">
          {revisions.length ? (
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {revisions.map((r) => (
                <li key={String(r.id)} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span>سورة رقم {String(r.surah)} — آخر مراجعة {fmtDateShort(String(r.last_date))}</span>
                  <Badge tone={Number(r.mastery) >= 4 ? 'green' : Number(r.mastery) >= 3 ? 'gold' : 'red'}>إتقان {String(r.mastery)}/5</Badge>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="لا يوجد سجل مراجعة بعد" />}
        </Section>
        <Section title="ملاحظات معلمي على تسميعي">
          {feedback.length ? (
            <ul className="space-y-2">
              {feedback.map((f) => (
                <li key={String(f.id)} className="rounded-xl border border-ink-100 dark:border-ink-700 p-3.5 text-sm">
                  <div className="flex items-center justify-between mb-1">
                    <b>{String(f.teacher_name ?? 'المعلم')}</b>
                    {f.rating != null && <Badge tone={Number(f.rating) >= 4 ? 'green' : 'gold'}>تقييم {String(f.rating)}/5</Badge>}
                  </div>
                  {f.mistakes && <p className="text-xs text-danger-600">الأخطاء: {String(f.mistakes)}</p>}
                  {f.comment && <p className="text-xs text-ink-500 mt-0.5">{String(f.comment)}</p>}
                </li>
              ))}
            </ul>
          ) : <EmptyState title="لا ملاحظات بعد" hint="ستظهر هنا ملاحظات معلمك بعد مراجعة تسجيلاتك" />}
        </Section>
      </div>
    </div>
  );
}
