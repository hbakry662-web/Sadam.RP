import Link from 'next/link';
import { PageHeader } from '@/components/ui';
import { TeachersClient } from './teachers-client';

export const dynamic = 'force-dynamic';

export default async function TeachersPage() {
  return (
    <div>
      <PageHeader title="إدارة المعلمين" subtitle="قائمة المعلمين وإسناد الحلقات والطلاب ومتابعة الأداء" />
      <div className="card card-pad">
        <TeachersClient />
      </div>
    </div>
  );
}

function TeacherLink({ id, name }: { id: number; name: string }) {
  return <Link href={`/staff/teachers/${id}`} className="font-bold hover:text-brand-700">{name}</Link>;
}
