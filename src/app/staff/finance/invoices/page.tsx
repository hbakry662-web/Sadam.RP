import { query, setting } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { InvoicesClient } from './invoices-client';

export const dynamic = 'force-dynamic';

export default async function InvoicesPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'finance.view')) redirect('/staff');
  const students = query<{ id: number; name: string }>(
    `SELECT s.id, u.name FROM students s JOIN users u ON u.id = s.user_id WHERE s.status='active' ORDER BY u.name`);
  return (
    <div>
      <PageHeader title="الفواتير" subtitle="إصدار الفواتير وتسجيل الدفعات وإصدار الإيصالات" />
      <div className="card card-pad">
        <InvoicesClient students={students} currency={setting('currency', 'EGP')} canManage={can(user.role, 'finance.manage')} />
      </div>
    </div>
  );
}
