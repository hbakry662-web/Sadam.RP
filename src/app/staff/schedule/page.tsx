import Link from 'next/link';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { get, query } from '@/lib/db';
import { PageHeader, Section } from '@/components/ui';
import { ScheduleCalendar, type CalEvent } from '@/components/calendar';
import { redirect } from 'next/navigation';
import { CLASS_TYPES } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function SchedulePage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const wh: string[] = ["cl.status != 'cancelled'"];
  const params: unknown[] = [];
  if (user.role === 'branch_manager' && user.branch_id) { wh.push('cl.branch_id = ?'); params.push(user.branch_id); }
  const rows = query(
    `SELECT cl.id, cl.title, cl.session_date, cl.start_time, cl.end_time, cl.class_type, cl.status,
      h.name as halaqa_name, u.name as teacher_name
     FROM classes cl LEFT JOIN halaqat h ON h.id = cl.halaqa_id
     LEFT JOIN teachers t ON t.id = cl.teacher_id LEFT JOIN users u ON u.id = t.user_id
     WHERE ${wh.join(' AND ')} AND cl.session_date >= date('now', '-10 days') AND cl.session_date <= date('now', '+35 days')
     ORDER BY cl.session_date`, params);
  const events: CalEvent[] = rows.map((r) => ({
    id: Number(r.id), date: String(r.session_date), start: String(r.start_time).slice(0, 5), end: String(r.end_time).slice(0, 5),
    title: String(r.halaqa_name ?? r.title), subtitle: `${String(r.teacher_name ?? '')} • ${CLASS_TYPES[String(r.class_type)] ?? ''}`,
    color: r.status === 'completed' ? 'green' : 'blue',
  }));
  return (
    <div>
      <PageHeader title="الجدول الزمني" subtitle="جدول المؤسسة بالكامل — يومي وأسبوعي وشهري" actions={
        can(user.role, 'classes.manage') ? <Link href="/staff/classes?add=1" className="btn-primary btn-sm">جدولة حصة</Link> : null
      } />
      <div className="card card-pad">
        <ScheduleCalendar events={events} initialView="week" />
      </div>
    </div>
  );
}
