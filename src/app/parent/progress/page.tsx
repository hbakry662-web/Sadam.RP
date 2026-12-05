import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { PageHeader, Section, Badge, EmptyState, Progress, Timeline } from '@/components/ui';
import { fmtDateShort, gradeBadge, ASSESS_PERIODS, EXAM_TYPES } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function ParentProgressPage() {
  const user = await currentUser();
  if (!user || !user.parent_id) redirect('/login');
  const children = query<{ id: number; name: string }>(
    `SELECT s.id, u.name FROM student_parents sp JOIN students s ON s.id = sp.student_id JOIN users u ON u.id = s.user_id
     WHERE sp.parent_id = ? ORDER BY s.id`, [user.parent_id]);
  const data = children.map((c) => ({
    child: c,
    assessments: query(
      `SELECT * FROM periodic_assessments WHERE student_id = ? AND status != 'draft' ORDER BY period_end DESC LIMIT 12`, [c.id]),
    exams: query(
      `SELECT er.*, e.title, e.type, e.max_score, e.exam_date FROM exam_results er JOIN exams e ON e.id = er.exam_id
       WHERE er.student_id = ? ORDER BY e.exam_date DESC LIMIT 10`, [c.id]),
    attendance: query(
      `SELECT ca.status, COUNT(*) c FROM class_attendance ca WHERE ca.student_id = ? GROUP BY ca.status`, [c.id]),
  }));
  return (
    <div>
      <PageHeader title="نتائج الأبناء" subtitle="التقييمات الدورية التفصيلية ونتائج الاختبارات لكل ابن" />
      <div className="space-y-4">
        {data.map(({ child, assessments, exams }) => (
          <Section key={String(child.id)} title={String(child.name)}>
            {assessments.length || exams.length ? (
              <div className="grid lg:grid-cols-2 gap-4">
                <div>
                  {assessments.length ? (
                    <Timeline items={assessments.slice(0, 6).map((a) => ({
                      date: fmtDateShort(String(a.period_end)),
                      title: `${ASSESS_PERIODS[String(a.period_type)] ?? ''} — ${Math.round(Number(a.overall_score))}%`,
                      tone: Number(a.overall_score) >= 80 ? 'green' : Number(a.overall_score) >= 60 ? 'gold' : 'red',
                      body: (
                        <div>
                          <div className="flex items-center gap-2 mb-1"><Progress value={Number(a.overall_score)} /><Badge tone={a.status === 'reviewed' ? 'green' : 'gold'}>{a.status === 'reviewed' ? 'معتمد' : 'بالانتظار'}</Badge></div>
                          {a.strengths && <p className="text-xs"><b className="text-ok-600">القوة:</b> {String(a.strengths)}</p>}
                          {a.weaknesses && <p className="text-xs"><b className="text-danger-600">الضعف:</b> {String(a.weaknesses)}</p>}
                          {a.recommendations && <p className="text-xs"><b>التوصيات:</b> {String(a.recommendations)}</p>}
                        </div>
                      ),
                    }))} />
                  ) : <EmptyState title="لا تقييمات بعد" />}
                </div>
                <div>
                  {exams.length ? (
                    <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                      {exams.map((e) => {
                        const g = gradeBadge((Number(e.score) * 100) / Math.max(1, Number(e.max_score)));
                        return (
                          <li key={String(e.id)} className="flex items-center justify-between py-2.5 text-sm">
                            <div><b>{String(e.title)}</b> <span className="text-xs text-ink-400">{EXAM_TYPES[String(e.type)]} • {fmtDateShort(String(e.exam_date))}</span></div>
                            <span className={`badge ${g.cls}`}>{Number(e.score)}/{String(e.max_score)} — {g.label}</span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : <EmptyState title="لا نتائج اختبارات بعد" />}
                </div>
              </div>
            ) : <EmptyState title="لا نتائج مسجلة بعد" hint="ستظهر نتائج الأبناء هنا بعد أول تقييم أو اختبار" />}
          </Section>
        ))}
        {!data.length && <div className="card card-pad"><EmptyState title="لا أبناء مرتبطون بحسابك" /></div>}
      </div>
    </div>
  );
}
