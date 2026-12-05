import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { RecitationsClient } from './recitations-client';

export const dynamic = 'force-dynamic';

export default async function RecitationsPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'recitations.view')) redirect('/staff');
  return (
    <div>
      <PageHeader title="أرشيف التسميع الصوتي" subtitle="سجل تاريخي للتسجيلات وفق سياسات الاحتفاظ والوصول — مقارنة التطور" />
      <div className="card card-pad">
        <RecitationsClient role={user.role} />
      </div>
    </div>
  );
}
