import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { get, query } from '@/lib/db';
import { PageHeader, Section, Card, KV, Avatar, Badge, Progress, EmptyState } from '@/components/ui';
import { StudentTeacherPanel } from './teacher-panel';
import { fmtDateShort, fmtDate, gradeBadge, EXAM_TYPES } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function TeacherStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user || !user.teacher_id) redirect('/login');
  const sid = Number(id);
  const owned = get('SELECT 1 FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE hs.student_id = ? AND h.teacher_id = ?', [sid, user.teacher_id]);
  if (!owned) redirect('/teacher/students');
  const s = get<Record<string, unknown>>(
    `SELECT s.*, u.name, u.email, l.name as level_name, b.name as branch_name
     FROM students s JOIN users u ON u.id = s.user_id
     LEFT JOIN levels l ON l.id = s.level_id LEFT JOIN branches b ON b.id = s.branch_id WHERE s.id = ?`, [sid]);
  const plans = query(`SELECT * FROM memorization_plans WHERE student_id = ? ORDER BY id DESC`, [sid]);
  const revisions = query(`SELECT * FROM revision_records WHERE student_id = ? ORDER BY last_date DESC LIMIT 10`, [sid]);
  const audio = query(`SELECT ar.*, u.name as reviewer_name FROM audio_records ar LEFT JOIN users u ON u.id = ar.reviewed_by WHERE ar.student_id = ? ORDER BY ar.created_at DESC LIMIT 10`, [sid]);
  const assessments = query(`SELECT * FROM periodic_assessments WHERE student_id = ? AND status != 'draft' ORDER BY period_end DESC`, [sid]);
  const exams = query(`SELECT er.*, e.title, e.type, e.max_score, e.exam_date FROM exam_results er JOIN exams e ON e.id = er.exam_id WHERE er.student_id = ? ORDER BY e.exam_date DESC LIMIT 10`, [sid]);
  const attendance = query(`SELECT ca.status, cl.session_date, cl.title FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id WHERE ca.student_id = ? AND cl.teacher_id = ? ORDER BY cl.session_date DESC LIMIT 12`, [sid, user.teacher_id]);
  const criteria = query<{ id: number; name: string }>('SELECT id, name FROM assessment_criteria WHERE active = 1 ORDER BY order_index');

  return (
    <div>
      <PageHeader title={String(s?.name)} subtitle={`ملف الطالب لدى المعلم — ${String(s?.student_number)} • ${String(s?.halaqa_name ?? '')}`}
        actions={<Link href="/teacher/students" className="btn-outline btn-sm">← طلابي</Link>} />
      <div className="grid lg:grid-cols-4 gap-4">
        <Card>
          <div className="flex flex-col items-center text-center">
            <Avatar name={String(s?.name)} size={14} />
            <div className="mt-3 font-extrabold">{String(s?.name)}</div>
            <div className="text-xs text-ink-400 mb-3">{String(s?.level_name ?? '—')} • {String(s?.branch_name ?? '—')}</div>
            <div className="w-full text-start">
              <KV k="عدد سجلات التسميع" v={String(audio.length)} />
              <KV k="آخر تقييم دوري" v={assessments.length ? `${Math.round(Number(assessments[0].overall_score))}% (${fmtDateShort(String(assessments[0].period_end))})` : '—'} />
            </div>
          </div>
        </Card>
        <div className="lg:col-span-3 space-y-4">
          <StudentTeacherPanel sid={sid} criteria={criteria} assessments={assessments} plans={plans} revisions={revisions} />
          <Section title="سجل التسميع والتسجيلات">
            {audio.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {audio.map((a) => (
                  <li key={String(a.id)} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <span><b>سورة رقم {String(a.surah)}</b> (آيات {String(a.from_ayah)}–{String(a.to_ayah)}) <span className="text-xs text-ink-400">{fmtDateShort(String(a.created_at))}</span></span>
                    <Badge tone={a.status === 'approved' ? 'green' : a.status === 'retry' ? 'red' : 'gold'}>{a.status === 'approved' ? 'معتمد' : a.status === 'retry' ? 'إعادة' : a.status === 'reviewed' ? 'مراجَع' : 'جديد'}</Badge>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="لا توجد تسجيلات" />}
          </Section>
          <Section title="نتائج الاختبارات">
            {exams.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {exams.map((e) => {
                  const g = gradeBadge(Number(e.score));
                  return (
                    <li key={String(e.id)} className="flex items-center justify-between py-2.5 text-sm">
                      <div><b>{String(e.title)}</b> <span className="text-xs text-ink-400">{EXAM_TYPES[String(e.type)]} • {fmtDateShort(String(e.exam_date))}</span></div>
                      <span className={`badge ${g.cls}`}>{Number(e.score)}/{String(e.max_score)} — {g.label}</span>
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState title="لا توجد نتائج" />}
          </Section>
          <Section title="حضور الطالب في حصصك">
            {attendance.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {attendance.map((a, i) => (
                  <li key={i} className="flex items-center justify-between py-2 text-sm">
                    <span>{String(a.title)} <span className="text-xs text-ink-400">{fmtDateShort(String(a.session_date))}</span></span>
                    <Badge tone={a.status === 'absent' ? 'red' : a.status === 'late' ? 'gold' : 'green'}>{a.status === 'absent' ? 'غائب' : a.status === 'late' ? 'متأخر' : 'حاضر'}</Badge>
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
