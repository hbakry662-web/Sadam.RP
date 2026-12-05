import Link from 'next/link';
import { currentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { query, get } from '@/lib/db';
import { teacherDash } from '@/lib/queries';
import { PageHeader, Section, StatCard, Badge, Avatar } from '@/components/ui';
import { fmtDate, fmtDateShort, fmtTime, WEEKDAYS_AR } from '@/lib/utils';
import { Users, CircleDot, CalendarDays, Clock3, UserX, Mic, BookOpen, ClipboardList, AlertCircle } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function TeacherHome() {
  const user = await currentUser();
  if (!user || !user.teacher_id) redirect('/login');
  const t = user.teacher_id;
  const d = teacherDash(t);
  const todayClasses = query(
    `SELECT cl.*, h.name as halaqa_name FROM classes cl LEFT JOIN halaqat h ON h.id = cl.halaqa_id
     WHERE cl.teacher_id = ? AND cl.session_date = ? AND cl.status != 'cancelled' ORDER BY cl.start_time`, [t, new Date().toISOString().slice(0, 10)]);
  const upcoming = query(
    `SELECT cl.*, h.name as halaqa_name FROM classes cl LEFT JOIN halaqat h ON h.id = cl.halaqa_id
     WHERE cl.teacher_id = ? AND cl.session_date > date('now') AND cl.status = 'scheduled' ORDER BY cl.session_date LIMIT 6`, [t]);
  const followUps = query(
    `SELECT sa.id, sa.title, sa.description, sa.subject_label, sa.severity FROM system_alerts sa
     WHERE sa.status = 'new' AND sa.entity_type IN ('student','audio_record') AND (
       (sa.entity_type = 'student' AND sa.entity_id IN (SELECT hs.student_id FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE h.teacher_id = ?))
     ) LIMIT 5`, [t]);
  const myHalaqat = query(
    `SELECT h.*, (SELECT COUNT(*) FROM halaqa_students hs WHERE hs.halaqa_id = h.id AND hs.status='active') student_count
     FROM halaqat h WHERE h.teacher_id = ? AND h.status = 'active'`, [t]);
  const latestAudio = query(
    `SELECT ar.id, ar.created_at, u.name as student_name, ar.surah, ar.status FROM audio_records ar
     JOIN students s ON s.id = ar.student_id JOIN users u ON u.id = s.user_id
     WHERE ar.teacher_id = ? ORDER BY ar.created_at DESC LIMIT 5`, [t]);

  return (
    <div>
      <PageHeader title={`أهلًا، ${user.name.split(' ')[0]} أستاذ القرآن`} subtitle={`لوحة المعلم — ${fmtDate(new Date().toISOString().slice(0, 10))}`} />
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 mb-6">
        <StatCard label="طلابي" value={d.students} icon={<Users size={17} />} />
        <StatCard label="حلقاتي" value={d.halaqat} icon={<CircleDot size={17} />} tone="gold" />
        <StatCard label="حصص اليوم" value={d.classes_today} hint={`${d.upcoming} قادمة`} icon={<CalendarDays size={17} />} tone="blue" />
        <StatCard label="غياب اليوم" value={d.absent_today} icon={<UserX size={17} />} tone={d.absent_today ? 'red' : 'gray'} />
        <StatCard label="تسجيلات تسميع تنتظر المراجعة" value={d.pending_audio} icon={<Mic size={17} />} tone={d.pending_audio ? 'gold' : 'green'} hint={d.pending_audio ? 'بحاجة لتقييمك' : 'لا توجد تسجيلات معلقة'} />
        <StatCard label="واجبات بحاجة للتصحيح" value={d.assignments_to_grade} icon={<BookOpen size={17} />} tone={d.assignments_to_grade ? 'red' : 'green'} />
        <StatCard label="اختبارات مجدولة/مستحقة" value={d.due_exams} icon={<ClipboardList size={17} />} tone="blue" />
        <StatCard label="حصص مكتملة" value={d.completed_classes} icon={<Clock3 size={17} />} tone="green" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Section title="حصص اليوم" icon={<CalendarDays size={17} className="text-brand-700" />} actions={<Link href="/teacher/classes" className="text-xs font-bold text-brand-700 hover:underline">كل حصصي</Link>}>
          {todayClasses.length ? (
            <ul className="space-y-2.5">
              {todayClasses.map((c) => (
                <li key={String(c.id)} className="flex items-center justify-between rounded-xl border border-ink-100 dark:border-ink-700 p-3">
                  <div>
                    <Link href={`/teacher/classes/${c.id}`} className="font-bold text-sm hover:text-brand-700">{String(c.halaqa_name ?? c.title)}</Link>
                    <div className="text-xs text-ink-400"><span dir="ltr">{fmtTime(String(c.start_time))} — {fmtTime(String(c.end_time))}</span></div>
                  </div>
                  <Badge tone={c.status === 'completed' ? 'green' : 'blue'}>{c.status === 'completed' ? 'مكتملة' : 'مجدولة'}</Badge>
                </li>
              ))}
            </ul>
          ) : <p className="py-8 text-center text-sm text-ink-400">لا توجد حصص اليوم — استرح 🌿</p>}
        </Section>
        <Section title="الحصص القادمة" icon={<Clock3 size={17} className="text-info-600" />}>
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {upcoming.map((c) => (
              <li key={String(c.id)} className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-semibold">{String(c.halaqa_name ?? c.title)}</span>
                <span className="text-xs text-ink-400">{fmtDateShort(String(c.session_date))} — <span dir="ltr">{fmtTime(String(c.start_time)).slice(0, 5)}</span></span>
              </li>
            ))}
            {!upcoming.length && <li className="py-6 text-center text-sm text-ink-400">لا حصص قادمة مجدولة</li>}
          </ul>
        </Section>
        <Section title="حلقاتي" icon={<CircleDot size={17} className="text-brand-700" />}>
          <ul className="grid sm:grid-cols-2 gap-3">
            {myHalaqat.map((h) => {
              const days = JSON.parse(String(h.meeting_days)) as number[];
              return (
                <li key={String(h.id)} className="rounded-xl border border-ink-100 dark:border-ink-700 p-3.5">
                  <div className="flex items-center justify-between"><b className="text-sm">{String(h.name)}</b><Badge tone="blue">{String(h.student_count)} طالب</Badge></div>
                  <div className="text-xs text-ink-400 mt-1">{days.map((x) => WEEKDAYS_AR[x]).join('، ')} • <span dir="ltr">{String(h.start_time).slice(0, 5)}</span></div>
                </li>
              );
            })}
            {!myHalaqat.length && <li className="text-sm text-ink-400">لم تُسند إليك حلقات بعد</li>}
          </ul>
        </Section>
        <Section title="طلاب يحتاجون متابعة" icon={<AlertCircle size={17} className="text-danger-500" />} actions={<Link href="/teacher/students" className="text-xs font-bold text-brand-700 hover:underline">كل طلابي</Link>}>
          {followUps.length ? (
            <ul className="space-y-2">
              {followUps.map((f) => (
                <li key={String(f.id)} className="flex items-start gap-2 text-sm">
                  <Badge tone={f.severity === 'high' ? 'red' : 'gold'}>{f.severity === 'high' ? 'عالية' : 'متوسطة'}</Badge>
                  <div><b>{String(f.subject_label)}</b> — <span className="text-xs text-ink-500">{String(f.description)}</span></div>
                </li>
              ))}
            </ul>
          ) : <p className="py-6 text-center text-sm text-ink-400">لا تنبيهات متعلقة بطلابك حاليًا ✓</p>}
        </Section>
        <Section title="آخر تسجيلات التسميع" icon={<Mic size={17} className="text-brand-700" />} actions={<Link href="/teacher/recitations" className="text-xs font-bold text-brand-700 hover:underline">مراجعة التسميع</Link>}>
          {latestAudio.length ? (
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {latestAudio.map((a) => (
                <li key={String(a.id)} className="flex items-center justify-between py-2.5 text-sm">
                  <span><b>{String(a.student_name)}</b> — سورة رقم {String(a.surah)}</span>
                  <Badge tone={a.status === 'new' ? 'gold' : 'blue'}>{a.status === 'new' ? 'جديد' : 'قيد المراجعة'}</Badge>
                </li>
              ))}
            </ul>
          ) : <p className="py-6 text-center text-sm text-ink-400">لا توجد تسجيلات جديدة</p>}
        </Section>
      </div>
    </div>
  );
}
