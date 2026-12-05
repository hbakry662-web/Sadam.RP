import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { MaterialsClient } from './materials-client';

export const dynamic = 'force-dynamic';

export default async function MaterialsPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'materials.view')) redirect('/staff');
  return (
    <div>
      <PageHeader title="المحتوى التعليمي" subtitle="مكتبة الدروس والتجويد والتسجيلات والروابط — مصنفة حسب النوع والجمهور" />
      <div className="card card-pad">
        <MaterialsClient canManage={can(user.role, 'materials.manage')} />
      </div>
    </div>
  );
}
