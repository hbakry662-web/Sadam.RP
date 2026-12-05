import { query } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { ClassesClient } from './classes-client';

export const dynamic = 'force-dynamic';

export default async function ClassesPage() {
  const halaqat = query<{ id: number; name: string; start_time: string; end_time: string }>('SELECT id, name, start_time, end_time FROM halaqat WHERE status = ? ORDER BY id', ['active']);
  const branches = query<{ id: number; name: string }>('SELECT id, name FROM branches WHERE status = ? ORDER BY id', ['active']);
  return (
    <div>
      <PageHeader title="الحصص" subtitle="الحصص المجدولة والمكتملة — إنشاء وتعديل وإلغاء مع منع التعارض" />
      <div className="card card-pad">
        <ClassesClient halaqat={halaqat} branches={branches} />
      </div>
    </div>
  );
}
