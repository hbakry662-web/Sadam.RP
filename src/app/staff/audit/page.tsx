import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { AuditClient } from './audit-client';

export const dynamic = 'force-dynamic';

export default async function AuditPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'audit.view')) redirect('/staff');
  const rows = query(
    `SELECT a.*, u.name as user_name, u.role as user_role
     FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC LIMIT 300`);
  return (
    <div>
      <PageHeader title="سجل العمليات (Audit Log)" subtitle="تسجيل كل العمليات المهمة: المالية، الحسابات، الشهادات، الحضور، والإعدادات" />
      <div className="card card-pad">
        <AuditClient rows={rows} />
      </div>
    </div>
  );
}
