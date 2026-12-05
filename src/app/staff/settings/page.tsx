import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { settings } from '@/lib/db';
import { PERMISSION_CATALOG, ROLES, ROLE_LABEL } from '@/lib/rbac';
import { query } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { SettingsClient } from './settings-client';

export const dynamic = 'force-dynamic';

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'settings.manage')) redirect('/staff');
  const s = settings();
  const rules = query<Record<string, unknown>>('SELECT * FROM alert_rules ORDER BY category, id');
  const rolePerms = query<{ role_key: string; permission_key: string }>('SELECT role_key, permission_key FROM role_permissions');
  const criteria = query<{ id: number; name: string; active: number }>('SELECT id, name, active FROM assessment_criteria ORDER BY order_index');
  return (
    <div>
      <PageHeader title="إعدادات المؤسسة والنظام" subtitle="الهوية، العملة، سياسات التسجيلات، قواعد التنبيهات، مصفوفة الصلاحيات، والمراسلات" />
      <div className="card card-pad">
        <SettingsClient
          initialTab={tab ?? 'institution'}
          settings={s}
          rules={rules}
          rolePerms={rolePerms}
          criteria={criteria}
          roles={ROLES.map((r) => ({ key: r, label: ROLE_LABEL[r] }))}
          perms={PERMISSION_CATALOG}
        />
      </div>
    </div>
  );
}
