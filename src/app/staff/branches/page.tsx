import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { BranchesClient } from './branches-client';

export const dynamic = 'force-dynamic';

export default async function BranchesPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'branches.view')) redirect('/staff');
  return (
    <div>
      <PageHeader title="إدارة الفروع" subtitle="الإدارة المركزية لفروع المؤسسة وتعيين مديريها" />
      <div className="card card-pad">
        <BranchesClient canManage={can(user.role, 'branches.manage')} />
      </div>
    </div>
  );
}
