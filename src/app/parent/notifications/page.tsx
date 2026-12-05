import { currentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { NotificationsPage } from '@/components/notifications-page';

export const dynamic = 'force-dynamic';

export default async function NotificationsRoute() {
  const user = await currentUser();
  if (!user) redirect('/login');
  return <NotificationsPage />;
}
