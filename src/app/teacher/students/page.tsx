import Link from 'next/link';
import { currentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { query } from '@/lib/db';
import { PageHeader, Avatar, Badge, Card, EmptyState } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function TeacherStudentsPage() {
  const user = await currentUser();
  if (!user || !user.teacher_id) redirect('/login');
  const students = query(
    `SELECT DISTINCT s.id, u.name, s.student_number, s.status, l.name as level_name, h.name as halaqa_name,
      (SELECT ROUND(AVG(overall_score),0) FROM periodic_assessments pa WHERE pa.student_id = s.id AND pa.status != 'draft') avg_score,
      (SELECT COUNT(*) FROM audio_records ar WHERE ar.student_id = s.id AND ar.status IN ('new','in_review')) pending_audio,
      (SELECT COUNT(*) FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id
        WHERE ca.student_id = s.id AND cl.teacher_id = ? AND cl.session_date >= date('now','-30 days') AND ca.status='absent') absences
     FROM halaqa_students hs JOIN students s ON s.id = hs.student_id JOIN users u ON u.id = s.user_id
     JOIN halaqat h ON h.id = hs.halaqa_id LEFT JOIN levels l ON l.id = s.level_id
     WHERE h.teacher_id = ? AND hs.status = 'active' ORDER BY u.name`, [user.teacher_id, user.teacher_id]);
  return (
    <div>
      <PageHeader title="طلابي" subtitle={`الطلاب المرتبطون بحلقاتك فقط — ${students.length} طالب`} />
      {students.length ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {students.map((s) => (
            <Card key={String(s.id)}>
              <div className="flex items-center gap-3 mb-3">
                <Avatar name={String(s.name)} size={11} />
                <div className="min-w-0 flex-1">
                  <Link href={`/teacher/students/${s.id}`} className="font-bold hover:text-brand-700 truncate block">{String(s.name)}</Link>
                  <div className="text-xs text-ink-400">{String(s.halaqa_name)} • {String(s.level_name ?? '—')}</div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg bg-ink-50 dark:bg-ink-700/50 p-2">
                  <div className="font-extrabold text-base">{s.avg_score != null ? `${Math.round(Number(s.avg_score))}%` : '—'}</div>
                  <div className="text-ink-400">التقييم</div>
                </div>
                <div className="rounded-lg bg-ink-50 dark:bg-ink-700/50 p-2">
                  <div className={`font-extrabold text-base ${Number(s.pending_audio) ? 'text-gold-600' : ''}`}>{String(s.pending_audio)}</div>
                  <div className="text-ink-400">تسميع معلق</div>
                </div>
                <div className="rounded-lg bg-ink-50 dark:bg-ink-700/50 p-2">
                  <div className={`font-extrabold text-base ${Number(s.absences) >= 3 ? 'text-danger-600' : ''}`}>{String(s.absences)}</div>
                  <div className="text-ink-400">غياب 30ي</div>
                </div>
              </div>
              <Link href={`/teacher/students/${s.id}`} className="btn-outline btn-sm w-full mt-3">فتح ملف الطالب</Link>
            </Card>
          ))}
        </div>
      ) : (
        <div className="card card-pad"><EmptyState title="لا يوجد طلاب" hint="سيظهر طلابك هنا بعد إسناد حلقة إليك وتسجيل الطلاب بها" /></div>
      )}
    </div>
  );
}
