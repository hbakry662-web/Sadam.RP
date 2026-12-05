import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { UsersClient } from './users-client';

export const dynamic = 'force-dynamic';

export default async function UsersPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'users.manage')) redirect('/staff');
  const branches = query<{ id: number; name: string }>('SELECT id, name FROM branches ORDER BY id');
  void 0;
  return (
    <div>
      <PageHeader title="المستخدمون والصلاحيات" subtitle="إنشاء الحسابات وإدارة الأدوار وتعطيل الحسابات وإعادة تعيين كلمات المرور" />
      <div className="card card-pad">
        <UsersClient branches={branches} />
      </div>
    </div>
  );
}
