import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { SubscriptionsClient } from './subscriptions-client';

export const dynamic = 'force-dynamic';

export default async function SubscriptionsPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'finance.view')) redirect('/staff/finance');
  const students = query<{ id: number; name: string }>('SELECT s.id, u.name FROM students s JOIN users u ON u.id = s.user_id WHERE s.status = ? ORDER BY u.name', ['active']);
  const plans = query<{ id: number; name: string; period: string; price: number }>('SELECT id, name, period, price FROM subscription_plans WHERE status = ? ORDER BY price', ['active']);
  const branches = query<{ id: number; name: string }>('SELECT id, name FROM branches WHERE status = ? ORDER BY id', ['active']);
  return (
    <div>
      <PageHeader title="الاشتراكات" subtitle="اشتراكات الطلاب وحالتها المالية وتواريخ التجديد" />
      <div className="card card-pad">
        <SubscriptionsClient students={students} plans={plans} branches={branches} canManage={can(user.role, 'finance.manage')} />
      </div>
    </div>
  );
}
