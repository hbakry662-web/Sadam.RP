import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { AssignmentsView } from './assignments-view';

export const dynamic = 'force-dynamic';

export default async function StaffAssignmentsPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'assignments.view')) redirect('/staff');
  return (
    <div>
      <PageHeader title="الواجبات التعليمية" subtitle="متابعة الواجبات ونسب التسليم والتصحيح (الإضافة والتصحيح من لوحة المعلم)" />
      <div className="card card-pad">
        <AssignmentsView />
      </div>
    </div>
  );
}
