import { currentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { query } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { TeacherAssignments } from './assignments-client';

export const dynamic = 'force-dynamic';

export default async function TeacherAssignmentsPage() {
  const user = await currentUser();
  if (!user || !user.teacher_id) redirect('/login');
  const halaqat = query<{ id: number; name: string; student_count: number }>(
    `SELECT h.id, h.name, (SELECT COUNT(*) FROM halaqa_students hs WHERE hs.halaqa_id = h.id AND hs.status='active') student_count
     FROM halaqat h WHERE h.teacher_id = ? AND h.status = 'active'`, [user.teacher_id]);
  return (
    <div>
      <PageHeader title="الواجبات التعليمية" subtitle="إنشاء واجبات لحلقاتك ومتابعة التسليم والتصحيح وردود الفعل" />
      <div className="card card-pad">
        <TeacherAssignments halaqat={halaqat} />
      </div>
    </div>
  );
}
