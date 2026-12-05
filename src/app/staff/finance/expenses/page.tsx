import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { ExpensesClient } from './expenses-client';

export const dynamic = 'force-dynamic';

export default async function ExpensesPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'finance.manage')) redirect('/staff/finance');
  const branches = query<{ id: number; name: string }>('SELECT id, name FROM branches WHERE status = ? ORDER BY id', ['active']);
  return (
    <div>
      <PageHeader title="المصروفات" subtitle="تسجيل المصروفات وتصنيفها حسب الفئة والفرع" />
      <div className="card card-pad">
        <ExpensesClient branches={branches} />
      </div>
    </div>
  );
}
