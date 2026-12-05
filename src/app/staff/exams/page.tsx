import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { ExamsClient } from './exams-client';

export const dynamic = 'force-dynamic';

export default async function ExamsPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'exams.view')) redirect('/staff');
  const halaqat = query<{ id: number; name: string }>('SELECT id, name FROM halaqat WHERE status = ? ORDER BY id', ['active']);
  const students = query<{ id: number; name: string }>('SELECT s.id, u.name FROM students s JOIN users u ON u.id = s.user_id WHERE s.status = ? ORDER BY u.name', ['active']);
  return (
    <div>
      <PageHeader title="الاختبارات" subtitle="اختبارات الحفظ والتجويد والتلاوة والتقييمات الدورية — نتائجها وتطورها" />
      <div className="card card-pad">
        <ExamsClient halaqat={halaqat} students={students} canManage={can(user.role, 'exams.manage')} />
      </div>
    </div>
  );
}
