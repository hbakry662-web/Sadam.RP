import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { PlansClient } from './plans-client';

export const dynamic = 'force-dynamic';

export default async function PlansPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'finance.manage')) redirect('/staff/finance');
  return (
    <div>
      <PageHeader title="الباقات التعليمية" subtitle="إدارة باقات الاشتراك وأسعارها (شهري، ربع سنوي، سنوي، خاصة)" />
      <div className="card card-pad">
        <PlansClient />
      </div>
    </div>
  );
}
