import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { EnrollmentClient } from './enrollment-client';

export const dynamic = 'force-dynamic';

export default async function EnrollmentPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'enrollment.view')) redirect('/staff');
  const branches = query<{ id: number; name: string }>('SELECT id, name FROM branches ORDER BY id');
  return (
    <div>
      <PageHeader title="طلبات التسجيل" subtitle="مراجعة طلبات القبول وتحويل المقبول إلى ملف طالب رسمي" />
      <div className="card card-pad">
        <EnrollmentClient branches={branches} canManage={can(user.role, 'enrollment.manage')} />
      </div>
    </div>
  );
}
