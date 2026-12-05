import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { StudentAssignments } from './student-assignments';

export const dynamic = 'force-dynamic';

export default async function StudentAssignmentsPage() {
  const user = await currentUser();
  if (!user || !user.student_id) redirect('/login');
  return (
    <div>
      <PageHeader title="واجباتي" subtitle="سلّم واجباتك نصًا أو بتسجيل صوتي أو ملف مرفق، وتابع درجاتك وملاحظات معلمك" />
      <div className="card card-pad">
        <StudentAssignments />
      </div>
    </div>
  );
}
