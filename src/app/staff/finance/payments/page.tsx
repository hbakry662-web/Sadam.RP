import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { PaymentsClient } from './payments-client';

export const dynamic = 'force-dynamic';

export default async function PaymentsPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'finance.view')) redirect('/staff');
  return (
    <div>
      <PageHeader title="المدفوعات والإيصالات" subtitle="سجل الدفعات المسجلة مع إمكانية طباعة الإيصال" />
      <div className="card card-pad">
        <PaymentsClient />
      </div>
    </div>
  );
}
