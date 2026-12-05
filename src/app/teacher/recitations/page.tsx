import { currentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { TeacherRecitations } from './teacher-recitations';

export const dynamic = 'force-dynamic';

export default async function TeacherRecitationsPage() {
  const user = await currentUser();
  if (!user || !user.teacher_id) redirect('/login');
  return (
    <div>
      <PageHeader title="التسميع" subtitle="تشغيل تسجيلات الطلاب وتقييمها تفصيليًا وقبولها أو طلب إعادة — والأرشيف للمقارنة" />
      <TeacherRecitations teacherId={user.teacher_id} />
    </div>
  );
}
