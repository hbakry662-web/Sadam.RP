import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { PageHeader, Badge, EmptyState } from '@/components/ui';
import { fmtDateShort, MATERIAL_TYPES } from '@/lib/utils';
import { Library } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function StudentMaterialsPage() {
  const user = await currentUser();
  if (!user || !user.student_id) redirect('/login');
  const rows = query(
    `SELECT m.*, u.name as created_by_name FROM learning_materials m LEFT JOIN users u ON u.id = m.created_by
     WHERE m.visibility = 'all' OR (m.visibility = 'halaqa' AND m.halaqa_id IN (SELECT halaqa_id FROM halaqa_students WHERE student_id = ? AND status='active'))
     ORDER BY m.created_at DESC`, [user.student_id]);
  return (
    <div>
      <PageHeader title="المكتبة التعليمية" subtitle="الدروس والتسجيلات والروابط التي يشاركها معك معلمك والإدارة" />
      <div className="card card-pad">
        {rows.length ? (
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {rows.map((m) => (
              <li key={String(m.id)} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <b>{String(m.title)}</b>
                    <div className="text-xs text-ink-400 mt-0.5">{String(m.category ?? '')} • أضافه {String(m.created_by_name ?? 'الإدارة')} • {fmtDateShort(String(m.created_at))}</div>
                  </div>
                  <Badge tone="blue">{MATERIAL_TYPES[String(m.type)] ?? String(m.type)}</Badge>
                </div>
                {m.description && <p className="text-sm text-ink-500 mt-1.5">{String(m.description)}</p>}
                {m.url && <a href={String(m.url)} target="_blank" className="btn-outline btn-sm mt-2 inline-flex">فتح المحتوى ↗</a>}
              </li>
            ))}
          </ul>
        ) : <EmptyState icon={<Library size={24} />} title="المكتبة فارغة حاليًا" hint="ستظهر هنا دروس معلمك ومحتوى المؤسسة التعليمي" />}
      </div>
    </div>
  );
}
