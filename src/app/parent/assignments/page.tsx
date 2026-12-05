import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { PageHeader, Section, Badge, EmptyState } from '@/components/ui';
import { fmtDateShort } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function ParentAssignmentsPage() {
  const user = await currentUser();
  if (!user || !user.parent_id) redirect('/login');
  const rows = query(
    `SELECT u.name as student_name, a.title, a.description, a.due_date, a.status as a_status,
      s.submitted_at, s.status as sub_status, s.score, s.feedback, t.name as teacher_name
     FROM assignment_targets at2
     JOIN assignments a ON a.id = at2.assignment_id
     JOIN students st ON st.id = at2.student_id JOIN users u ON u.id = st.user_id
     LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = at2.student_id
     LEFT JOIN teachers tt ON tt.id = a.teacher_id LEFT JOIN users t ON t.id = tt.user_id
     WHERE at2.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?) AND a.status = 'active'
     ORDER BY a.due_date IS NULL, a.due_date DESC, u.name LIMIT 100`, [user.parent_id]);
  return (
    <div>
      <PageHeader title="واجبات الأبناء" subtitle="متابعة واجبات أبنائك وحالة تسليمها ودرجاتها (التسليم من حساب الابن نفسه)" />
      <div className="card card-pad">
        {rows.length ? (
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {rows.map((r, i) => (
              <li key={i} className="py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <b className="text-sm">{String(r.student_name)}</b>
                  <span className="text-sm text-ink-500"> — {String(r.title)}</span>
                  <div className="text-xs text-ink-400 mt-0.5">{String(r.teacher_name ?? '—')} • {r.due_date ? `التسليم: ${fmtDateShort(String(r.due_date))}` : 'بلا موعد'}</div>
                </div>
                <div className="flex items-center gap-2">
                  {r.sub_status === 'graded' ? <Badge tone="green">الدرجة: {String(r.score)}</Badge>
                    : r.submitted_at ? <Badge tone="blue">سُلّم</Badge>
                    : <Badge tone="gold">لم يُسلَّم</Badge>}
                </div>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="لا واجبات حالية" />}
      </div>
    </div>
  );
}
