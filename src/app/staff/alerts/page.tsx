import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { get, query } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { AlertsClient } from './alerts-client';

export const dynamic = 'force-dynamic';

export default async function AlertsPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'alerts.view')) redirect('/staff');
  const rules = query<Record<string, unknown>>('SELECT * FROM alert_rules ORDER BY category, id');
  const stats = {
    new: get<{ c: number }>("SELECT COUNT(*) c FROM system_alerts WHERE status='new'")?.c ?? 0,
    in_progress: get<{ c: number }>("SELECT COUNT(*) c FROM system_alerts WHERE status='in_progress'")?.c ?? 0,
    resolved: get<{ c: number }>("SELECT COUNT(*) c FROM system_alerts WHERE status='resolved'")?.c ?? 0,
    dismissed: get<{ c: number }>("SELECT COUNT(*) c FROM system_alerts WHERE status='dismissed'")?.c ?? 0,
  };
  return (
    <div>
      <PageHeader title="التنبيهات الذكية" subtitle="مراقبة تلقائية للبيانات بك قواعد قابلة للتعديل — مع منع تكرار التنبيهات" />
      <div className="card card-pad">
        <AlertsClient rules={rules} stats={stats} canHandle={can(user.role, 'alerts.handle')} canConfigure={can(user.role, 'settings.manage')} />
      </div>
    </div>
  );
}
