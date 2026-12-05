import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { ScheduleCalendar, type CalEvent } from '@/components/calendar';
import { CLASS_TYPES } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function StudentClassesPage() {
  const user = await currentUser();
  if (!user || !user.student_id) redirect('/login');
  const rows = query(
    `SELECT cl.id, cl.title, cl.session_date, cl.start_time, cl.end_time, cl.class_type, cl.status, cl.meeting_url,
      h.name as halaqa_name, u.name as teacher_name,
      (SELECT ca.status FROM class_attendance ca WHERE ca.class_id = cl.id AND ca.student_id = ?) as my_attendance
     FROM classes cl LEFT JOIN halaqat h ON h.id = cl.halaqa_id
     LEFT JOIN teachers t ON t.id = cl.teacher_id LEFT JOIN users u ON u.id = t.user_id
     WHERE cl.halaqa_id IN (SELECT halaqa_id FROM halaqa_students WHERE student_id = ? AND status='active')
       AND cl.status != 'cancelled' AND cl.session_date >= date('now','-10 days') AND cl.session_date <= date('now','+35 days')
     ORDER BY cl.session_date`, [user.student_id, user.student_id]);
  const events: CalEvent[] = rows.map((r) => ({
    id: Number(r.id), date: String(r.session_date), start: String(r.start_time).slice(0, 5), end: String(r.end_time).slice(0, 5),
    title: String(r.title || r.halaqa_name), subtitle: CLASS_TYPES[String(r.class_type)] ?? '',
    color: r.my_attendance === 'absent' ? 'red' : r.status === 'completed' ? 'green' : 'blue',
  }));
  return (
    <div>
      <PageHeader title="حصصي" subtitle="جدول حلقتك — اللون الأحمر يعني غيابًا مسجلًا، والأخضر حصة حضرتها واكتملت" />
      <div className="card card-pad">
        <ScheduleCalendar events={events} initialView="week" />
      </div>
    </div>
  );
}
