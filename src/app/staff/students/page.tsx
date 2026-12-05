import { query } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { StudentsClient } from './students-client';

export const dynamic = 'force-dynamic';

export default async function StudentsPage() {
  const branches = query<{ id: number; name: string }>('SELECT id, name FROM branches WHERE status = ? ORDER BY id', ['active']);
  const levels = query<{ id: number; name: string }>('SELECT id, name FROM levels ORDER BY order_index');
  const halaqat = query<{ id: number; name: string }>('SELECT id, name FROM halaqat WHERE status = ? ORDER BY id', ['active']);
  const teachers = query<{ id: number; name: string }>(
    'SELECT t.id, u.name FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.status = ? ORDER BY u.name', ['active']);
  return (
    <div>
      <PageHeader title="إدارة الطلاب" subtitle="قائمة الطلاب الكاملة مع الفلترة والبحث وتصدير البيانات" />
      <div className="card card-pad">
        <StudentsClient branches={branches} levels={levels} halaqat={halaqat} teachers={teachers} />
      </div>
    </div>
  );
}
