import Link from 'next/link';
import { redirect } from 'next/navigation';
import { get, query } from '@/lib/db';
import { PageHeader, Section, Card, Badge, KV, Avatar, Progress, EmptyState } from '@/components/ui';
import { fmtDate, fmtDateShort, WEEKDAYS_AR, CLASS_TYPES } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function TeacherProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tid = Number(id);
  const t = get<Record<string, unknown>>(
    `SELECT t.*, u.name, u.email, u.phone, u.status as user_status, b.name as branch_name
     FROM teachers t JOIN users u ON u.id = t.user_id LEFT JOIN branches b ON b.id = t.branch_id WHERE t.id = ?`, [tid]);
  if (!t) redirect('/staff/teachers');
  const halaqat = query(`SELECT h.*, (SELECT COUNT(*) FROM halaqa_students hs WHERE hs.halaqa_id = h.id AND hs.status='active') student_count FROM halaqat h WHERE h.teacher_id = ? AND h.status='active'`, [tid]);
  const studentIds = halaqat.map((h) => h.id);
  const students = studentIds.length ? query(
    `SELECT s.id, u.name, l.name as level_name FROM halaqa_students hs JOIN students s ON s.id = hs.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN levels l ON l.id = s.level_id WHERE hs.halaqa_id IN (${studentIds.join(',')}) AND hs.status='active' ORDER BY u.name`) : [];
  const schedule = query(`SELECT cl.* FROM classes cl WHERE cl.teacher_id = ? AND cl.session_date >= date('now') AND cl.status='scheduled' ORDER BY cl.session_date, cl.start_time LIMIT 14`, [tid]);
  const stats = get<Record<string, unknown>>(
    `SELECT (SELECT COUNT(*) FROM classes WHERE teacher_id = ? AND status='completed') completed,
            (SELECT COUNT(*) FROM classes WHERE teacher_id = ? AND status='cancelled') cancelled,
            (SELECT ROUND(100.0 * SUM(CASE WHEN ca.status IN ('present','late') THEN 1 ELSE 0 END) / NULLIF(COUNT(*),0), 0)
              FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id WHERE cl.teacher_id = ?) attendance_rate,
            (SELECT COUNT(*) FROM audio_records WHERE teacher_id = ? AND status='approved') approved_audio,
            (SELECT ROUND(AVG(er.score), 1) FROM exam_results er JOIN exams e ON e.id = er.exam_id WHERE e.teacher_id = ?) avg_exam_score`,
    [tid, tid, tid, tid, tid]);
  const assessments = query(`SELECT pa.*, u.name as student_name FROM periodic_assessments pa JOIN students s ON s.id = pa.student_id JOIN users u ON u.id = s.user_id WHERE pa.teacher_id = ? ORDER BY pa.id DESC LIMIT 10`, [tid]);
  const payments = query(`SELECT * FROM teacher_payments WHERE teacher_id = ? ORDER BY id DESC LIMIT 8`, [tid]);

  return (
    <div>
      <PageHeader title={String(t.name)} subtitle={`ملف المعلم — ${String(t.teacher_number)}`}
        actions={<Link href="/staff/teachers" className="btn-outline btn-sm">← قائمة المعلمين</Link>} />
      <div className="grid lg:grid-cols-4 gap-4">
        <Card>
          <div className="flex flex-col items-center text-center">
            <Avatar name={String(t.name)} size={16} />
            <div className="mt-3 font-extrabold">{String(t.name)}</div>
            <div className="text-xs text-ink-400 mb-3" dir="ltr">{String(t.email)}</div>
            <Badge tone={t.user_status === 'active' ? 'green' : 'red'}>{t.user_status === 'active' ? 'نشط' : 'موقوف'}</Badge>
            <div className="w-full mt-4 text-start">
              <KV k="التخصص" v={String(t.specialty ?? '—')} />
              <KV k="المؤهل" v={String(t.qualification ?? '—')} />
              <KV k="الفرع" v={String(t.branch_name ?? '—')} />
              <KV k="تاريخ الانضمام" v={t.join_date ? fmtDate(String(t.join_date)) : '—'} />
              <KV k="الهاتف" v={<span dir="ltr">{String(t.phone ?? '—')}</span>} />
            </div>
          </div>
        </Card>
        <div className="lg:col-span-3 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MiniStat label="حصص مكتملة" value={String(stats?.completed ?? 0)} />
            <MiniStat label="نسبة حضور طلابه" value={stats?.attendance_rate != null ? `${String(stats.attendance_rate)}%` : '—'} progress={Number(stats?.attendance_rate ?? 0)} />
            <MiniStat label="تسجيلات معتمدة" value={String(stats?.approved_audio ?? 0)} tone="gold" />
            <MiniStat label="متوسط درجات اختباراته" value={stats?.avg_exam_score != null ? `${Number(stats.avg_exam_score)}` : '—'} progress={Number(stats?.avg_exam_score ?? 0)} tone="gold" />
          </div>
          <Section title={`الحلقات المسندة إليه (${halaqat.length})`}>
            {halaqat.length ? (
              <ul className="grid sm:grid-cols-2 gap-3">
                {halaqat.map((h) => (
                  <li key={String(h.id)} className="rounded-xl border border-ink-100 dark:border-ink-700 p-4">
                    <div className="flex items-center justify-between">
                      <Link href={`/staff/halaqat/${h.id}`} className="font-bold text-sm hover:text-brand-700">{String(h.name)}</Link>
                      <Badge tone="blue">{String(h.student_count)} طالب</Badge>
                    </div>
                    <div className="text-xs text-ink-400 mt-1">{JSON.parse(String(h.meeting_days)).map((d: number) => WEEKDAYS_AR[d]).join('، ')} — <span dir="ltr">{String(h.start_time).slice(0, 5)}-{String(h.end_time).slice(0, 5)}</span></div>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="لا توجد حلقات مسندة" hint="أضف حلقة وأسندها لهذا المعلم" />}
          </Section>
          <Section title={`الطلاب التابعون له (${students.length})`}>
            {students.length ? (
              <div className="flex flex-wrap gap-2">
                {students.map((s) => (
                  <Link key={String(s.id)} href={`/staff/students/${s.id}`} className="btn-outline btn-sm">{String(s.name)}</Link>
                ))}
              </div>
            ) : <EmptyState title="لا يوجد طلاب" />}
          </Section>
          <Section title="الجدول الأسبوعي القادم">
            {schedule.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {schedule.map((c) => (
                  <li key={String(c.id)} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="font-semibold">{String(c.title)} <span className="text-xs text-ink-400">({CLASS_TYPES[String(c.class_type)]})</span></span>
                    <span className="text-xs text-ink-400">{fmtDateShort(String(c.session_date))} — <span dir="ltr">{String(c.start_time).slice(0, 5)}</span></span>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="لا توجد حصص قادمة" />}
          </Section>
          {assessments.length > 0 && (
            <Section title="آخر تقييماته الدورية للطلاب">
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {assessments.map((a) => (
                  <li key={String(a.id)} className="flex items-center justify-between py-2.5 text-sm">
                    <div><b>{String(a.student_name)}</b> <span className="text-xs text-ink-400">{fmtDateShort(String(a.period_end))}</span></div>
                    <Badge tone={Number(a.overall_score) >= 80 ? 'green' : Number(a.overall_score) >= 60 ? 'gold' : 'red'}>{Math.round(Number(a.overall_score))}%</Badge>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {payments.length > 0 && (
            <Section title="المستحقات المالية">
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {payments.map((p) => (
                  <li key={String(p.id)} className="flex items-center justify-between py-2.5 text-sm">
                    <div>{String(p.period_label ?? '—')} — <span className="text-xs text-ink-400">{p.type === 'bonus' ? 'مكافأة' : 'راتب'}</span></div>
                    <div className="flex items-center gap-2">
                      <b>{Number(p.amount).toLocaleString('ar-EG')} ج.م</b>
                      <Badge tone={p.status === 'paid' ? 'green' : 'red'}>{p.status === 'paid' ? 'مدفوع' : 'مستحق'}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, progress, tone = 'green' }: { label: string; value: string; progress?: number; tone?: 'green' | 'gold' }) {
  return (
    <div className="stat-card">
      <span className="text-xs font-semibold text-ink-500 dark:text-ink-300">{label}</span>
      <span className="text-xl font-extrabold">{value}</span>
      {progress != null && <Progress value={progress} tone={tone} />}
    </div>
  );
}
