import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query, get } from '@/lib/db';
import { studentDash } from '@/lib/queries';
import { PageHeader, Section, StatCard, Badge, Progress, EmptyState } from '@/components/ui';
import { fmtDate, fmtDateShort, fmtTime } from '@/lib/utils';
import { CalendarDays, BookOpen, Mic, Award, CalendarCheck, ClipboardList, Trophy } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function StudentHome() {
  const user = await currentUser();
  if (!user || !user.student_id) redirect('/login');
  const sid = user.student_id;
  const d = studentDash(sid);
  const me = get<Record<string, unknown>>(
    `SELECT s.*, u.name, l.name as level_name,
      (SELECT h3.name FROM halaqa_students hs3 JOIN halaqat h3 ON h3.id = hs3.halaqa_id WHERE hs3.student_id = s.id AND hs3.status='active' LIMIT 1) as halaqa_name,
      (SELECT u2.name FROM halaqa_students hs JOIN halaqat h2 ON h2.id = hs.halaqa_id JOIN teachers t ON t.id = h2.teacher_id JOIN users u2 ON u2.id = t.user_id WHERE hs.student_id = s.id AND hs.status='active' LIMIT 1) as teacher_name
     FROM students s JOIN users u ON u.id = s.user_id LEFT JOIN levels l ON l.id = s.level_id
     WHERE s.id = ?`, [sid]);
  const plans = query(`SELECT * FROM memorization_plans WHERE student_id = ? ORDER BY id DESC LIMIT 5`, [sid]);
  const latestAssessments = query(`SELECT * FROM periodic_assessments WHERE student_id = ? AND status != 'draft' ORDER BY period_end DESC LIMIT 5`, [sid]);
  const recentExams = query(`SELECT er.*, e.title, e.max_score, e.exam_date FROM exam_results er JOIN exams e ON e.id = er.exam_id WHERE er.student_id = ? ORDER BY e.exam_date DESC LIMIT 5`, [sid]);
  const pendingAssignments = query(
    `SELECT a.title, a.due_date FROM assignment_targets at2 JOIN assignments a ON a.id = at2.assignment_id
     WHERE at2.student_id = ? AND a.status='active' AND a.id NOT IN (SELECT assignment_id FROM assignment_submissions WHERE student_id = ?) LIMIT 5`, [sid, sid]);

  return (
    <div>
      <PageHeader title={`أهلًا بك، ${String(me?.name).split(' ')[0]} 🌙`} subtitle={`لوحة الطالب — ${String(me?.halaqa_name ?? 'بدون حلقة')} • معلمك: ${String(me?.teacher_name ?? '—')}`} />
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 mb-6">
        <StatCard label="واجبات مستحقة" value={d.assignments_due} icon={<BookOpen size={17} />} tone={d.assignments_due ? 'gold' : 'green'} />
        <StatCard label="تسميعات بانتظار المراجعة" value={d.pending_audio} icon={<Mic size={17} />} tone={d.pending_audio ? 'gold' : 'green'} />
        <StatCard label="حضور آخر 30 يومًا" value={`${d.attended_last30} حصة`} hint={`غياب: ${d.missed_last30}`} icon={<CalendarCheck size={17} />} tone="blue" />
        <StatCard label="متوسط تقييماتي" value={d.avgAssessment != null ? `${Math.round(Number(d.avgAssessment))}%` : '—'} icon={<ClipboardList size={17} />} tone={Number(d.avgAssessment) >= 80 ? 'green' : 'gold'} />
        <StatCard label="شهاداتي المعتمدة" value={d.certificates} icon={<Award size={17} />} tone="gold" />
        <StatCard label="المستوى" value={String(me?.level_name ?? '—')} icon={<Trophy size={17} />} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Section title="حصتي القادمة" icon={<CalendarDays size={17} className="text-brand-700" />} actions={<Link href="/student/classes" className="text-xs font-bold text-brand-700 hover:underline">جدولي الكامل</Link>}>
          {d.nextClass ? (
            <div className="rounded-xl border border-brand-200 dark:border-brand-700 bg-brand-50/60 dark:bg-brand-900/20 p-4">
              <div className="font-extrabold text-lg mb-1">{String(d.nextClass.title)}</div>
              <div className="text-sm text-ink-500">{fmtDate(String(d.nextClass.session_date))} • <span dir="ltr">{fmtTime(String(d.nextClass.start_time))} – {fmtTime(String(d.nextClass.end_time))}</span></div>
              <div className="text-sm text-ink-400 mt-1">معلمك: {String(d.nextClass.teacher_name ?? '—')}</div>
              {d.nextClass.meeting_url && <a href={String(d.nextClass.meeting_url)} target="_blank" className="btn-primary btn-sm mt-3 inline-block">انضم للحصة ↗</a>}
            </div>
          ) : <EmptyState title="لا توجد حصص قادمة مجدولة" hint="راجع جدولك لاحقًا أو تواصل مع معلمك" />}
        </Section>

        <Section title="خطط حفظي" icon={<BookOpen size={17} className="text-brand-700" />} actions={<Link href="/student/recitations" className="text-xs font-bold text-brand-700 hover:underline">سجل التسميع</Link>}>
          {plans.length ? (
            <ul className="space-y-3">
              {plans.map((p) => (
                <li key={String(p.id)} className="rounded-xl border border-ink-100 dark:border-ink-700 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <b>سورة رقم {String(p.surah)} — الآيات {String(p.from_ayah)} إلى {String(p.to_ayah)}</b>
                    <Badge tone={p.status === 'completed' ? 'green' : 'blue'}>{p.status === 'completed' ? 'مكتملة ✅' : 'قيد التنفيذ'}</Badge>
                  </div>
                  <div className="mt-2 flex items-center gap-3"><Progress value={Number(p.progress_percent)} /><span className="text-xs font-bold">{Number(p.progress_percent)}%</span></div>
                  {p.target_date && <div className="text-xs text-ink-400 mt-1">المستهدف: {fmtDateShort(String(p.target_date))}</div>}
                </li>
              ))}
            </ul>
          ) : <EmptyState title="لا توجد خطط حفظ" hint="سيضع معلمك خطة حفظ لك قريبًا" />}
        </Section>

        <Section title="واجبات لم تُسلَّم" icon={<BookOpen size={17} className="text-danger-500" />} actions={<Link href="/student/assignments" className="text-xs font-bold text-brand-700 hover:underline">كل الواجبات</Link>}>
          {pendingAssignments.length ? (
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {pendingAssignments.map((a, i) => (
                <li key={i} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-semibold">{String(a.title)}</span>
                  {a.due_date && <Badge tone="gold">التسليم: {fmtDateShort(String(a.due_date))}</Badge>}
                </li>
              ))}
            </ul>
          ) : <p className="py-6 text-center text-sm text-ink-400">تسلمت كل واجباتك — أحسنت! 🎉</p>}
        </Section>

        <Section title="آخر تقييماتي ونتائجي" actions={<Link href="/student/results" className="text-xs font-bold text-brand-700 hover:underline">نتائجي التفصيلية</Link>}>
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {latestAssessments.slice(0, 3).map((a) => (
              <li key={`a${a.id}`} className="flex items-center justify-between py-2 text-sm">
                <span>تقييم دوري — {fmtDateShort(String(a.period_end))}</span>
                <b className={Number(a.overall_score) >= 80 ? 'text-ok-600' : 'text-gold-600'}>{Math.round(Number(a.overall_score))}%</b>
              </li>
            ))}
            {recentExams.slice(0, 3).map((e) => (
              <li key={`e${e.id}`} className="flex items-center justify-between py-2 text-sm">
                <span>{String(e.title)} — {fmtDateShort(String(e.exam_date))}</span>
                <b>{Number(e.score)}/{String(e.max_score)}</b>
              </li>
            ))}
            {!latestAssessments.length && !recentExams.length && <li className="py-6 text-center text-sm text-ink-400">لا نتائج مسجلة بعد</li>}
          </ul>
        </Section>
      </div>
    </div>
  );
}
