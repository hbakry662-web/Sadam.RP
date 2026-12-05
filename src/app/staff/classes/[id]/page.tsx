import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { get, query } from '@/lib/db';
import { PageHeader, Section, Card, Badge, KV, EmptyState } from '@/components/ui';
import { ClassSession } from './class-session';
import { fmtDate, fmtTime, CLASS_TYPES } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function ClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) redirect('/login');
  const cid = Number(id);
  const cls = get<Record<string, unknown>>(
    `SELECT cl.*, h.name as halaqa_name, u.name as teacher_name, b.name as branch_name
     FROM classes cl LEFT JOIN halaqat h ON h.id = cl.halaqa_id
     LEFT JOIN teachers t ON t.id = cl.teacher_id LEFT JOIN users u ON u.id = t.user_id
     LEFT JOIN branches b ON b.id = cl.branch_id WHERE cl.id = ?`, [cid]);
  if (!cls) redirect('/staff/classes');
  const students = query(
    `SELECT s.id, u.name, s.status,
      (SELECT ca.status FROM class_attendance ca WHERE ca.class_id = ? AND ca.student_id = s.id) as attendance
     FROM halaqa_students hs JOIN students s ON s.id = hs.student_id JOIN users u ON u.id = s.user_id
     WHERE hs.halaqa_id = ? AND hs.status = 'active' ORDER BY u.name`, [cid, cls.halaqa_id]);
  const isTeacherOwner = user.role === 'teacher' && user.teacher_id === cls.teacher_id;
  const canRecord = can(user.role, 'attendance.record') || isTeacherOwner;
  const canReport = isTeacherOwner || ['super_admin', 'admin', 'branch_manager'].includes(user.role);

  return (
    <div>
      <PageHeader title={String(cls.title)} subtitle={`${String(cls.halaqa_name ?? '—')} • ${fmtDate(String(cls.session_date))} • ${fmtTime(String(cls.start_time))}` as string}
        actions={<Link href="/staff/classes" className="btn-outline btn-sm">← الحصص</Link>} />
      <div className="grid lg:grid-cols-4 gap-4">
        <Card>
          <KV k="النوع" v={CLASS_TYPES[String(cls.class_type)] ?? String(cls.class_type)} />
          <KV k="الحلقة" v={String(cls.halaqa_name ?? '—')} />
          <KV k="المعلم" v={String(cls.teacher_name ?? '—')} />
          <KV k="الفرع" v={String(cls.branch_name ?? '—')} />
          <KV k="التوقيت" v={<span dir="ltr">{fmtTime(String(cls.start_time))} — {fmtTime(String(cls.end_time))}</span>} />
          <KV k="الحالة" v={<Badge tone={cls.status === 'completed' ? 'green' : cls.status === 'cancelled' ? 'red' : 'blue'}>{cls.status === 'completed' ? 'مكتملة' : cls.status === 'cancelled' ? 'ملغاة' : 'مجدولة'}</Badge>} />
          <KV k="رابط الاجتماع" v={cls.meeting_url ? <a href={String(cls.meeting_url)} target="_blank" className="text-brand-700 hover:underline break-all">انضم للحصة ↗</a> : 'لم يُضف بعد'} />
          {cls.notes && <KV k="ملاحظات" v={String(cls.notes)} />}
        </Card>
        <div className="lg:col-span-3">
          {canRecord ? (
            <ClassSession
              classId={cid}
              canReport={canReport}
              initialStatus={String(cls.status)}
              initialReport={String(cls.report ?? '')}
              initialNotes={String(cls.notes ?? '')}
              students={students.map((s) => ({ id: Number(s.id), name: String(s.name), attendance: String(s.attendance ?? '') }))}
            />
          ) : (
            <Section title="الطلاب المشاركون">
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {students.map((s) => <li key={String(s.id)} className="py-2.5 text-sm font-semibold">{String(s.name)}</li>)}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
