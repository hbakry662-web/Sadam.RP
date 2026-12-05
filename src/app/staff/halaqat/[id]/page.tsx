import Link from 'next/link';
import { redirect } from 'next/navigation';
import { get, query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { PageHeader, Section, Card, Badge, KV, EmptyState } from '@/components/ui';
import { HalaqaStudentsManager } from './students-manager';
import { fmtDateShort, fmtTime, WEEKDAYS_AR, HALAQA_TYPES, CLASS_TYPES } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function HalaqaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) redirect('/login');
  const hid = Number(id);
  const h = get<Record<string, unknown>>(
    `SELECT h.*, b.name as branch_name, l.name as level_name, u.name as teacher_name,
      (SELECT COUNT(*) FROM halaqa_students hs WHERE hs.halaqa_id = h.id AND hs.status='active') student_count
     FROM halaqat h LEFT JOIN branches b ON b.id = h.branch_id LEFT JOIN levels l ON l.id = h.level_id
     LEFT JOIN teachers t ON t.id = h.teacher_id LEFT JOIN users u ON u.id = t.user_id WHERE h.id = ?`, [hid]);
  if (!h) redirect('/staff/halaqat');
  const students = query(
    `SELECT s.id, u.name, s.status, hs.joined_at, hs.status as active_status, l.name as level_name
     FROM halaqa_students hs JOIN students s ON s.id = hs.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN levels l ON l.id = s.level_id WHERE hs.halaqa_id = ? ORDER BY u.name`, [hid]);
  const classes = query(`SELECT * FROM classes WHERE halaqa_id = ? ORDER BY session_date DESC LIMIT 20`, [hid]);
  const candidates = query(
    `SELECT s.id, u.name FROM students s JOIN users u ON u.id = s.user_id
     WHERE s.status='active' AND s.id NOT IN (SELECT student_id FROM halaqa_students WHERE halaqa_id = ? AND status='active')
     ${h.branch_id ? 'AND s.branch_id = ' + Number(h.branch_id) : ''} ORDER BY u.name`, [hid]);
  const canManage = can(user.role, 'halaqat.manage');
  const meetingDays = JSON.parse(String(h.meeting_days)) as number[];

  return (
    <div>
      <PageHeader title={String(h.name)} subtitle={`حلقة ${HALAQA_TYPES[String(h.type)] ?? ''} — ${String(h.branch_name ?? 'بلا فرع')}`}
        actions={<Link href="/staff/halaqat" className="btn-outline btn-sm">← الحلقات</Link>} />
      <div className="grid lg:grid-cols-4 gap-4">
        <Card>
          <div className="text-start">
            <KV k="المعلم المسؤول" v={h.teacher_name && h.teacher_id ? <Link href={`/staff/teachers/${h.teacher_id}`} className="text-brand-700">{String(h.teacher_name)}</Link> : <Badge tone="red">بلا معلم</Badge>} />
            <KV k="المستوى" v={String(h.level_name ?? '—')} />
            <KV k="عدد الطلاب" v={`${String(h.student_count)} / ${String(h.capacity)}`} />
            <KV k="أيام الدراسة" v={meetingDays.map((d) => WEEKDAYS_AR[d]).join('، ')} />
            <KV k="التوقيت" v={<span dir="ltr">{fmtTime(String(h.start_time))} — {fmtTime(String(h.end_time))}</span>} />
            <KV k="الحالة" v={h.status === 'active' ? 'نشطة' : 'مؤرشفة'} />
            <KV k="الخطة التعليمية" v={String(h.plan_summary ?? '—')} />
          </div>
        </Card>
        <div className="lg:col-span-3 space-y-4">
          <Section title={`طلاب الحلقة (${Number(h.student_count)})`} actions={canManage ? <span className="text-xs text-ink-400">الإضافة تتم من الأزرار أدناه</span> : undefined}>
            {canManage ? (
              <HalaqaStudentsManager halaqaId={hid} students={students} candidates={candidates} />
            ) : (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {students.map((s) => (
                  <li key={String(s.id)} className="flex items-center justify-between py-2.5 text-sm">
                    <Link href={`/staff/students/${s.id}`} className="font-bold hover:text-brand-700">{String(s.name)}</Link>
                    <Badge tone={s.active_status === 'active' ? 'green' : 'gray'}>{s.active_status === 'active' ? 'نشط' : 'مغادر'}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="حصص الحلقة الأخيرة والقادمة">
            {classes.length ? (
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead><tr><th className="th">النوع</th><th className="th">التاريخ</th><th className="th">التوقيت</th><th className="th">الحالة</th><th className="th"></th></tr></thead>
                  <tbody>
                    {classes.map((c) => (
                      <tr key={String(c.id)} className="table-row">
                        <td className="td">{CLASS_TYPES[String(c.class_type)] ?? String(c.class_type)}</td>
                        <td className="td">{fmtDateShort(String(c.session_date))}</td>
                        <td className="td" dir="ltr">{fmtTime(String(c.start_time))}-{fmtTime(String(c.end_time))}</td>
                        <td className="td"><Badge tone={c.status === 'completed' ? 'green' : c.status === 'cancelled' ? 'red' : 'blue'}>{c.status === 'completed' ? 'مكتملة' : c.status === 'cancelled' ? 'ملغاة' : 'مجدولة'}</Badge></td>
                        <td className="td"><Link href={`/staff/classes/${c.id}`} className="text-xs font-bold text-brand-700 hover:underline">تفاصيل</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyState title="لا توجد حصص" />}
          </Section>
        </div>
      </div>
    </div>
  );
}
