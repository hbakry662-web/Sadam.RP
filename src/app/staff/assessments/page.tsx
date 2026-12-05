import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { AssessmentsClient } from './assessments-client';

export const dynamic = 'force-dynamic';

export default async function AssessmentsPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'assessments.view')) redirect('/staff');
  return (
    <div>
      <PageHeader title="التقييمات الدورية" subtitle="متابعة تقييم المعلمين الدورية للطلاب واعتمادها ومراجعة التطور" />
      <div className="card card-pad">
        <AssessmentsClient canReview={can(user.role, 'assessments.review')} />
      </div>
    </div>
  );
}
