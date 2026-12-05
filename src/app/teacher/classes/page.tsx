import { currentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { query } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { ScheduleCalendar, type CalEvent } from '@/components/calendar';
import { CLASS_TYPES } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function TeacherClassesPage() {
  const user = await currentUser();
  if (!user || !user.teacher_id) redirect('/login');
  const rows = query(
    `SELECT cl.id, cl.title, cl.session_date, cl.start_time, cl.end_time, cl.class_type, cl.status, h.name as halaqa_name
     FROM classes cl LEFT JOIN halaqat h ON h.id = cl.halaqa_id
     WHERE cl.teacher_id = ? AND cl.status != 'cancelled' AND cl.session_date >= date('now','-10 days') AND cl.session_date <= date('now','+35 days')
     ORDER BY cl.session_date`, [user.teacher_id]);
  const events: CalEvent[] = rows.map((r) => ({
    id: Number(r.id), date: String(r.session_date), start: String(r.start_time).slice(0, 5), end: String(r.end_time).slice(0, 5),
    title: String(r.halaqa_name ?? r.title), subtitle: CLASS_TYPES[String(r.class_type)] ?? '',
    color: r.status === 'completed' ? 'green' : 'blue',
  }));
  return (
    <div>
      <PageHeader title="حصصي" subtitle="جدولك الأسبوعي — ادخل على الحصة لتسجيل الحضور وكتابة التقرير" />
      <div className="card card-pad">
        <ScheduleCalendar events={events} initialView="week" />
      </div>
    </div>
  );
}
