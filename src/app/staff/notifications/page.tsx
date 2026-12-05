import { currentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { NotificationsPage } from '@/components/notifications-page';

export const dynamic = 'force-dynamic';

export default async function NotificationsRoute() {
  const user = await currentUser();
  if (!user) redirect('/login');
  return (
    <div>
      <PageHeader title="الإشعارات" subtitle="مركز الإشعارات الموحد لكل المستخدمين حسب الصلاحيات" />
      <NotificationsPage />
    </div>
  );
}
