import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { TeacherPaymentsClient } from './teacher-payments-client';

export const dynamic = 'force-dynamic';

export default async function TeacherPaymentsPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'finance.teacher_payments')) redirect('/staff/finance');
  const teachers = query<{ id: number; name: string }>('SELECT t.id, u.name FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.status = ? ORDER BY u.name', ['active']);
  return (
    <div>
      <PageHeader title="مستحقات المعلمين" subtitle="تسجيل الرواتب والمكافآت ومتابعة الصرف" />
      <div className="card card-pad">
        <TeacherPaymentsClient teachers={teachers} />
      </div>
    </div>
  );
}
