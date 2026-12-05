import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { MessagesClient } from '@/components/messages-client';

export const dynamic = 'force-dynamic';

export default async function MessagesPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'messages.use')) redirect('/');
  return (
    <div>
      <PageHeader title="الرسائل" subtitle="مراسلات داخلية وفق صلاحيات الأدوار — لا يمكن الاطلاع على محادثات لا تخصك" />
      <MessagesClient meId={user.id} />
    </div>
  );
}
