import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query, get } from '@/lib/db';
import { PageHeader, Section, StatCard, Badge, EmptyState, Timeline } from '@/components/ui';
import { fmtDateShort, EXAM_TYPES, gradeBadge, ATTENDANCE_STATUS } from '@/lib/utils';
import { ClipboardList, CalendarCheck, BarChart3 } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function StudentResultsPage() {
  const user = await currentUser();
  if (!user || !user.student_id) redirect('/login');
  const sid = user.student_id;
  const assessments = query(
    `SELECT pa.*, ar.score as criteria_score, ac.name as criteria_name FROM periodic_assessments pa
     LEFT JOIN assessment_results ar ON ar.assessment_id = pa.id LEFT JOIN assessment_criteria ac ON ac.id = ar.criteria_id
     WHERE pa.student_id = ? AND pa.status != 'draft' ORDER BY pa.period_end DESC`, [sid]);
  const exams = query(
    `SELECT er.*, e.title, e.type, e.max_score, e.exam_date FROM exam_results er JOIN exams e ON e.id = er.exam_id
     WHERE er.student_id = ? ORDER BY e.exam_date DESC LIMIT 20`, [sid]);
  const att = query(
    `SELECT ca.status, cl.session_date, cl.title FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id
     WHERE ca.student_id = ? ORDER BY cl.session_date DESC LIMIT 15`, [sid]);
  const attStats = get<{ present: number; absent: number; late: number; total: number }>(
    `SELECT SUM(CASE WHEN ca.status='present' THEN 1 ELSE 0 END) present, SUM(CASE WHEN ca.status='absent' THEN 1 ELSE 0 END) absent,
      SUM(CASE WHEN ca.status='late' THEN 1 ELSE 0 END) late, COUNT(*) total
     FROM class_attendance ca WHERE ca.student_id = ?`, [sid]) ?? { present: 0, absent: 0, late: 0, total: 0 };
  const avg = get<{ avg: number }>('SELECT ROUND(AVG(overall_score),1) avg FROM periodic_assessments WHERE student_id = ? AND status != \'draft\'', [sid]);

  // تجميع معايير كل تقييم
  const byAssessment = new Map<number, { row: Record<string, unknown>; criteria: Array<{ name: string; score: number }> }>();
  for (const r of assessments) {
    const id = Number(r.id);
    if (!byAssessment.has(id)) byAssessment.set(id, { row: r, criteria: [] });
    if (r.criteria_name) byAssessment.get(id)!.criteria.push({ name: String(r.criteria_name), score: Number(r.criteria_score) });
  }

  return (
    <div>
      <PageHeader title="نتائجي وتطوري" subtitle="التقييم الدوري التفصيلي، نتائج الاختبارات، وسجل حضورك" />
      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard label="متوسط التقييمات" value={avg?.avg != null ? `${Math.round(Number(avg.avg))}%` : '—'} icon={<ClipboardList size={17} />} tone={Number(avg?.avg) >= 80 ? 'green' : 'gold'} />
        <StatCard label="حصص حضرتها" value={`${attStats.present + attStats.late}/${attStats.total}`} icon={<CalendarCheck size={17} />} tone="blue" />
        <StatCard label="اختبارات مرصودة" value={exams.length} icon={<BarChart3 size={17} />} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Section title="Timeline التطور — التقييمات الدورية">
          {byAssessment.size ? (
            <Timeline items={[...byAssessment.values()].map(({ row, criteria }) => ({
              date: fmtDateShort(String(row.period_end)),
              title: `تقييم ${row.period_type === 'weekly' ? 'أسبوعي' : row.period_type === 'monthly' ? 'شهري' : row.period_type === 'quarterly' ? 'ربع سنوي' : row.period_type === 'yearly' ? 'سنوي' : 'نهاية مستوى'} — ${Math.round(Number(row.overall_score))}%`,
              tone: Number(row.overall_score) >= 80 ? 'green' : Number(row.overall_score) >= 60 ? 'gold' : 'red',
              body: (
                <div>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {criteria.map((c, i) => <Badge key={i} tone={c.score >= 4 ? 'green' : c.score >= 3 ? 'gold' : 'red'}>{c.name}: {c.score}/5</Badge>)}
                  </div>
                  {row.strengths && <p className="text-xs"><b className="text-ok-600">القوة:</b> {String(row.strengths)}</p>}
                  {row.weaknesses && <p className="text-xs"><b className="text-danger-600">الضعف:</b> {String(row.weaknesses)}</p>}
                  {row.recommendations && <p className="text-xs"><b>التوصيات:</b> {String(row.recommendations)}</p>}
                  {row.next_goals && <p className="text-xs"><b>أهداف قادمة:</b> {String(row.next_goals)}</p>}
                </div>
              ),
            }))} />
          ) : <EmptyState title="لا توجد تقييمات دورية بعد" hint="سيقيّمك معلمك دوريًا وستظهر النتائج هنا" />}
        </Section>

        <div className="space-y-4">
          <Section title="نتائج الاختبارات">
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
            ) : <EmptyState title="لا توجد نتائج اختبارات بعد" />}
          </Section>
          <Section title="سجل الحضور الأخير">
            {att.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {att.map((a, i) => (
                  <li key={i} className="flex items-center justify-between py-2 text-sm">
                    <span>{String(a.title)} <span className="text-xs text-ink-400">{fmtDateShort(String(a.session_date))}</span></span>
                    <Badge tone={a.status === 'absent' ? 'red' : a.status === 'late' ? 'gold' : a.status === 'excused' ? 'blue' : 'green'}>{ATTENDANCE_STATUS[String(a.status)]}</Badge>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="لا سجل حضور بعد" />}
          </Section>
        </div>
      </div>
    </div>
  );
}
