import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { get, query } from '@/lib/db';
import { PageHeader, Card, KV, Badge } from '@/components/ui';
import { ClassSession } from '@/app/staff/classes/[id]/class-session';
import { fmtDate, fmtTime, CLASS_TYPES } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function TeacherClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user || !user.teacher_id) redirect('/login');
  const cid = Number(id);
  const cls = get<Record<string, unknown>>(
    `SELECT cl.*, h.name as halaqa_name FROM classes cl LEFT JOIN halaqat h ON h.id = cl.halaqa_id
     WHERE cl.id = ? AND cl.teacher_id = ?`, [cid, user.teacher_id]);
  if (!cls) redirect('/teacher/classes');
  const students = query(
    `SELECT s.id, u.name,
      (SELECT ca.status FROM class_attendance ca WHERE ca.class_id = ? AND ca.student_id = s.id) as attendance
     FROM halaqa_students hs JOIN students s ON s.id = hs.student_id JOIN users u ON u.id = s.user_id
     WHERE hs.halaqa_id = ? AND hs.status = 'active' ORDER BY u.name`, [cid, cls.halaqa_id]);
  return (
    <div>
      <PageHeader title={String(cls.title)} subtitle={`${String(cls.halaqa_name ?? '—')} • ${fmtDate(String(cls.session_date))} • ${fmtTime(String(cls.start_time))}`} />
      <div className="grid lg:grid-cols-4 gap-4">
        <Card>
          <KV k="النوع" v={CLASS_TYPES[String(cls.class_type)] ?? String(cls.class_type)} />
          <KV k="الحلقة" v={String(cls.halaqa_name ?? '—')} />
          <KV k="الحالة" v={<Badge tone={cls.status === 'completed' ? 'green' : 'blue'}>{cls.status === 'completed' ? 'مكتملة' : 'مجدولة'}</Badge>} />
          <KV k="رابط الاجتماع" v={cls.meeting_url ? <a href={String(cls.meeting_url)} target="_blank" className="text-brand-700 hover:underline break-all">انضم للحصة ↗</a> : 'لم يُضف'} />
          <KV k="الطلاب" v={String(students.length)} />
        </Card>
        <div className="lg:col-span-3">
          <ClassSession
            classId={cid}
            canReport
            initialStatus={String(cls.status)}
            initialReport={String(cls.report ?? '')}
            initialNotes={String(cls.notes ?? '')}
            students={students.map((s) => ({ id: Number(s.id), name: String(s.name), attendance: String(s.attendance ?? '') }))}
          />
        </div>
      </div>
    </div>
  );
}
