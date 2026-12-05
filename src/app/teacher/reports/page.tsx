import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query, get } from '@/lib/db';
import { PageHeader, Section, StatCard, Progress, Badge } from '@/components/ui';
import { Users, Mic, CalendarCheck, ClipboardList } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function TeacherReportsPage() {
  const user = await currentUser();
  if (!user || !user.teacher_id) redirect('/login');
  const t = user.teacher_id;
  const students = query<{ id: number; name: string; avg_score: number | null; absences: number; pending_audio: number; avg_exam: number | null }>(
    `SELECT s.id, u.name,
      (SELECT ROUND(AVG(overall_score),0) FROM periodic_assessments pa WHERE pa.student_id = s.id AND pa.status != 'draft') avg_score,
      (SELECT COUNT(*) FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id WHERE ca.student_id = s.id AND cl.teacher_id = ? AND cl.session_date >= date('now','-30 days') AND ca.status='absent') absences,
      (SELECT COUNT(*) FROM audio_records ar WHERE ar.student_id = s.id AND ar.status IN ('new','in_review')) pending_audio,
      (SELECT ROUND(AVG(er.score * 100.0 / e.max_score),0) FROM exam_results er JOIN exams e ON e.id = er.exam_id WHERE er.student_id = s.id AND e.teacher_id = ?) avg_exam
     FROM halaqa_students hs JOIN students s ON s.id = hs.student_id JOIN users u ON u.id = s.user_id
     JOIN halaqat h ON h.id = hs.halaqa_id WHERE h.teacher_id = ? AND hs.status = 'active' GROUP BY s.id ORDER BY u.name`, [t, t, t]);
  const attTotal = get<{ c: number }>(`SELECT COUNT(*) c FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id WHERE cl.teacher_id = ? AND cl.session_date >= date('now','-30 days')`, [t])?.c ?? 0;
  const attPresent = get<{ c: number }>(`SELECT COUNT(*) c FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id WHERE cl.teacher_id = ? AND cl.session_date >= date('now','-30 days') AND ca.status = 'present'`, [t])?.c ?? 0;
  const attRate = attTotal ? Math.round((attPresent / attTotal) * 100) : 0;
  const avgAssess = students.filter((s) => s.avg_score != null);
  const overallAvg = avgAssess.length ? Math.round(avgAssess.reduce((a, s) => a + Number(s.avg_score), 0) / avgAssess.length) : 0;
  const pendingTotal = students.reduce((a, s) => a + Number(s.pending_audio), 0);
  const examsAvg = students.filter((s) => s.avg_exam != null);
  const examAvg = examsAvg.length ? Math.round(examsAvg.reduce((a, s) => a + Number(s.avg_exam), 0) / examsAvg.length) : 0;
  return (
    <div>
      <PageHeader title="تقاريري" subtitle="تقارير مبنية على بيانات فعلية من سجلات طلابك (آخر 30 يومًا للحضور)" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="نسبة الحضور" value={`${attRate}%`} icon={<CalendarCheck size={17} />} tone={attRate >= 85 ? 'green' : 'gold'} />
        <StatCard label="متوسط التقييمات" value={overallAvg ? `${overallAvg}%` : '—'} icon={<ClipboardList size={17} />} tone={overallAvg >= 80 ? 'green' : 'gold'} />
        <StatCard label="متوسط الاختبارات" value={examAvg ? `${examAvg}%` : '—'} icon={<ClipboardList size={17} />} tone={examAvg >= 80 ? 'green' : 'gold'} />
        <StatCard label="تسميع معلق" value={pendingTotal} icon={<Mic size={17} />} tone={pendingTotal ? 'gold' : 'green'} />
      </div>
      <Section title="أداء الطلاب" icon={<Users size={17} className="text-brand-700" />}>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead><tr>
              <th className="th text-start">الطالب</th>
              <th className="th text-start">التقييم الدوري</th>
              <th className="th text-start">الاختبارات</th>
              <th className="th text-start">غياب (30ي)</th>
              <th className="th text-start">تسميع معلق</th>
            </tr></thead>
            <tbody>
              {students.map((s) => (
                <tr key={String(s.id)} className="table-row">
                  <td className="td font-bold">{String(s.name)}</td>
                  <td className="td"><div className="flex items-center gap-2 min-w-[110px]"><Progress value={Number(s.avg_score ?? 0)} tone={Number(s.avg_score) >= 80 ? 'green' : Number(s.avg_score) >= 60 ? 'gold' : 'red'} /><span className="text-xs">{s.avg_score ?? '—'}</span></div></td>
                  <td className="td">{s.avg_exam != null ? `${Math.round(Number(s.avg_exam))}%` : '—'}</td>
                  <td className="td">{Number(s.absences) >= 3 ? <Badge tone="red">{String(s.absences)}</Badge> : String(s.absences)}</td>
                  <td className="td">{Number(s.pending_audio) ? <Badge tone="gold">{String(s.pending_audio)}</Badge> : '0'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}
