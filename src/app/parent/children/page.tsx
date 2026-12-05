import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { parentChildren } from '@/lib/queries';
import { PageHeader, Section, Card, KV, Avatar, Badge, EmptyState } from '@/components/ui';
import { fmtMoney } from '@/lib/utils';
import { currency } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function ParentChildrenPage() {
  const user = await currentUser();
  if (!user || !user.parent_id) redirect('/login');
  const children = parentChildren(user.parent_id);
  const cur = currency();
  return (
    <div>
      <PageHeader title="أبنائي" subtitle={`ملفات مختصرة لأبنائك — ${children.length} طالب مرتبط بحسابك`} />
      <div className="grid lg:grid-cols-2 gap-4">
        {children.map((c) => (
          <Card key={String(c.id)}>
            <div className="flex items-center gap-3 mb-4">
              <Avatar name={String(c.name)} size={11} />
              <div>
                <div className="font-extrabold">{String(c.name)}</div>
                <div className="text-xs text-ink-400">رقم الطالب: <span dir="ltr">{String(c.student_number)}</span></div>
              </div>
              <div className="ms-auto"><Badge tone={c.status === 'active' ? 'green' : 'gray'}>{c.status === 'active' ? 'نشط' : String(c.status)}</Badge></div>
            </div>
            <KV k="الحلقة" v={String(c.halaqa_name ?? '—')} />
            <KV k="المعلم" v={String(c.teacher_name ?? '—')} />
            <KV k="المستوى" v={String(c.level_name ?? '—')} />
            <KV k="الفرع" v={String(c.branch_name ?? '—')} />
            <KV k="متوسط التقييم" v={c.avg_assessment != null ? `${Math.round(Number(c.avg_assessment))}%` : '—'} />
            <KV k="غياب 30 يومًا" v={String(c.absences)} />
            <KV k="الشهادات" v={String(c.certificates)} />
            <KV k="المستحقات" v={fmtMoney(Number(c.outstanding ?? 0), cur)} />
          </Card>
        ))}
        {!children.length && <div className="card card-pad"><EmptyState title="لا أبناء مرتبطون" hint="تواصل مع الإدارة لربط أبنائك بحسابك" /></div>}
      </div>
    </div>
  );
}
