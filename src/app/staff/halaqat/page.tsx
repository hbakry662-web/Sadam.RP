import { query } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { HalaqatClient } from './halaqat-client';

export const dynamic = 'force-dynamic';

export default async function HalaqatPage() {
  const branches = query<{ id: number; name: string }>('SELECT id, name FROM branches WHERE status = ? ORDER BY id', ['active']);
  const teachers = query<{ id: number; name: string }>('SELECT t.id, u.name FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.status = ? ORDER BY u.name', ['active']);
  const levels = query<{ id: number; name: string }>('SELECT id, name FROM levels ORDER BY order_index');
  return (
    <div>
      <PageHeader title="إدارة الحلقات" subtitle="الحلقات التعليمية ومعلموها وطلابها وخططها وجداولها" />
      <div className="card card-pad">
        <HalaqatClient branches={branches} teachers={teachers} levels={levels} />
      </div>
    </div>
  );
}
