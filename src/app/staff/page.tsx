import Link from 'next/link';
import { currentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { get, run } from '@/lib/db';
import { runAlertScan } from '@/lib/alerts';
import { can } from '@/lib/rbac';
import {
  dashStats, monthlyStudents, monthlyFinance, attendanceRate, upcomingClasses, latestPayments, latestStudents,
  halaqaDistribution, teacherPerformance, branchComparison, certificatesPerMonth, pendingCertificateRequests,
  newApplications, studentsNeedingFollowUp, teachersToday, currency,
} from '@/lib/queries';
import { PageHeader, Section, StatCard, Badge, Avatar } from '@/components/ui';
import { TrendChart, BarsChart, DonutChart } from '@/components/charts';
import { fmtDate, fmtDateShort, fmtTime, fmtMoney, dayName, ALERT_SEVERITY } from '@/lib/utils';
import {
  Users, GraduationCap, CircleDot, CalendarDays, CheckCircle2, Clock3, UserX, Wallet,
  Building2, Award, BellRing, TrendingUp, UserPlus, CalendarPlus, FileSpreadsheet, Coins, BadgeCheck,
} from 'lucide-react';

export const dynamic = 'force-dynamic';
export default async function StaffDashboard() {
  const user = await currentUser();
  if (!user) redirect('/login');
  // فحص التنبيهات دوريًا (كل ساعة على الأكثر) دون إزعاج واجهة المستخدم
  try {
    const last = get<{ value: string }>("SELECT value FROM institution_settings WHERE key = 'last_alert_scan'")?.value;
    const age = last ? (Date.now() - new Date(last.replace(' ', 'T') + 'Z').getTime()) / 3600000 : 99;
    if (age > 1) { runAlertScan(); run("UPDATE institution_settings SET value = datetime('now') WHERE key = 'last_alert_scan'", []); }
  } catch {}

  const st = dashStats();
  const cur = currency();
  const isAccountant = user.role === 'accountant';
  const branchScopeId = user.role === 'branch_manager' ? user.branch_id : null;
  const upcoming = upcomingClasses(7, branchScopeId);
  const payments = latestPayments(6);
  const newStudents = latestStudents(6);
  const alerts = can(user.role, 'alerts.view') ? studentsNeedingFollowUp(5) : [];
  const apps = can(user.role, 'enrollment.view') ? newApplications(5) : [];
  const certReqs = can(user.role, 'certificates.view') ? pendingCertificateRequests() : [];
  const todaysTeachers = can(user.role, 'classes.view') ? teachersToday() : [];

  return (
    <div>
      <PageHeader
        title={`مرحبًا، ${user.name.split(' ')[0]}`}
        subtitle={`ملخص المؤسسة اليوم — ${fmtDate(new Date().toISOString().slice(0, 10))}`}
        actions={
          <>
            {can(user.role, 'students.manage') && <Link href="/staff/students?add=1" className="btn-primary btn-sm"><UserPlus size={14} /> إضافة طالب</Link>}
            {can(user.role, 'classes.manage') && <Link href="/staff/classes?add=1" className="btn-outline btn-sm"><CalendarPlus size={14} /> جدولة حصة</Link>}
            {can(user.role, 'finance.manage') && <Link href="/staff/finance/invoices?add=1" className="btn-outline btn-sm"><ReceiptIcon /> فاتورة</Link>}
            {can(user.role, 'certificates.view') && <Link href="/staff/certificates" className="btn-outline btn-sm"><Award size={14} /> الشهادات</Link>}
          </>
        }
      />

      {/* الإحصائيات */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 mb-6">
        <StatCard label="إجمالي الطلاب" value={st.students_total} hint={`${st.students_active} نشط`} icon={<Users size={17} />} />
        <StatCard label="المعلمون" value={st.teachers_count} icon={<GraduationCap size={17} />} tone="gold" />
        <StatCard label="الحلقات النشطة" value={st.halaqat_count} icon={<CircleDot size={17} />} tone="blue" />
        <StatCard label="حصص اليوم" value={st.classes_today} hint={`${st.classes_done_today} مكتملة • ${st.classes_upcoming_today} قادمة`} icon={<CalendarDays size={17} />} />
        <StatCard label="غياب اليوم" value={st.absent_today} icon={<UserX size={17} />} tone={st.absent_today > 0 ? 'red' : 'gray'} />
        <StatCard label="الاشتراكات النشطة" value={st.subs_active} hint={`${st.subs_expired} منتهية`} icon={<BadgeCheck size={17} />} tone="green" />
        {!isAccountant && <StatCard label="إجمالي الإيرادات" value={fmtMoney(st.revenue, cur)} icon={<Coins size={17} />} tone="gold" />}
        <StatCard label="المبالغ المستحقة" value={fmtMoney(st.outstanding, cur)} icon={<Wallet size={17} />} tone={st.outstanding > 0 ? 'red' : 'green'} />
        {!isAccountant && <StatCard label="الفروع" value={st.branches_count} icon={<Building2 size={17} />} tone="blue" />}
        {!isAccountant && <StatCard label="الشهادات الصادرة" value={st.certs_count} icon={<Award size={17} />} tone="gold" />}
        {can(user.role, 'alerts.view') && <StatCard label="تنبيهات تحتاج تدخل" value={st.alerts_open} icon={<BellRing size={17} />} tone={st.alerts_open ? 'red' : 'green'} />}
        <StatCard label="نسبة الحضور (30 يوم)" value={`${attendanceRate()}%`} icon={<TrendingUp size={17} />} tone="green" />
      </div>

      {/* الرسوم البيانية */}
      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <Section title="نمو عدد الطلاب" icon={<Users size={17} className="text-brand-700" />}>
          <TrendChart data={monthlyStudents()} keys={[{ key: 'students', label: 'طلاب جدد' }]} />
        </Section>
        <Section title="الإيرادات والمصروفات" icon={<Coins size={17} className="text-gold-600" />}>
          <TrendChart data={monthlyFinance()} keys={[{ key: 'revenue', label: 'إيرادات', color: '#145C43' }, { key: 'expenses', label: 'مصروفات', color: '#C25A45' }]} />
        </Section>
        <Section title="توزيع الطلاب على الحلقات" icon={<CircleDot size={17} className="text-brand-700" />}>
          <DonutChart data={halaqaDistribution()} />
        </Section>
        <Section title="أداء المعلمين (حصص مكتملة ونسبة حضور)" icon={<GraduationCap size={17} className="text-brand-700" />}>
          <BarsChart data={teacherPerformance().map((t) => ({ name: t.name, classes: t.classes_count, attendance: t.attendance_rate ?? 0 }))}
            keys={[{ key: 'classes', label: 'حصص مكتملة' }, { key: 'attendance', label: 'نسبة الحضور %', color: '#D5B46A' }]} />
        </Section>
        <Section title="مقارنة الفروع" icon={<Building2 size={17} className="text-brand-700" />}>
          <BarsChart data={branchComparison().map((b) => ({ name: b.name, students: b.students, teachers: b.teachers, halaqat: b.halaqat }))}
            keys={[{ key: 'students', label: 'الطلاب' }, { key: 'teachers', label: 'المعلمون', color: '#D5B46A' }, { key: 'halaqat', label: 'الحلقات', color: '#3E6E9E' }]} />
        </Section>
        <Section title="الشهادات الصادرة (6 أشهر)" icon={<Award size={17} className="text-gold-600" />}>
          <BarsChart data={certificatesPerMonth()} keys={[{ key: 'certificates', label: 'شهادات', color: '#D5B46A' }]} />
        </Section>
      </div>

      {/* القوائم */}
      <div className="grid lg:grid-cols-2 gap-4">
        <Section title="الحصص القادمة" icon={<CalendarDays size={17} className="text-brand-700" />} actions={<Link href="/staff/schedule" className="text-xs font-bold text-brand-700 dark:text-brand-300 hover:underline">الجدول الكامل</Link>}>
          <UpcomingTable rows={upcoming} />
        </Section>
        {can(user.role, 'alerts.view') && (
          <Section title="تنبيهات تحتاج إلى تدخل" icon={<BellRing size={17} className="text-danger-500" />} actions={<Link href="/staff/alerts" className="text-xs font-bold text-brand-700 dark:text-brand-300 hover:underline">مركز التنبيهات</Link>}>
            {alerts.length ? (
              <ul className="space-y-2.5">
                {alerts.map((a) => (
                  <li key={String(a.id)} className="flex items-start gap-3 rounded-xl border border-ink-100 dark:border-ink-700 p-3">
                    <Badge tone={String(a.severity) === 'high' ? 'red' : String(a.severity) === 'medium' ? 'gold' : 'gray'}>{ALERT_SEVERITY[String(a.severity)]}</Badge>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-ink-800 dark:text-ink-100 truncate">{String(a.title)} — {String(a.subject_label)}</div>
                      <div className="text-xs text-ink-500 dark:text-ink-300 line-clamp-2">{String(a.description)}</div>
                    </div>
                    <div className="text-[11px] text-ink-400 whitespace-nowrap">{fmtDateShort(String(a.created_at))}</div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-400 py-6 text-center">لا توجد تنبيهات جديدة — بارك الله فيكم ✓</p>}
          </Section>
        )}
        {can(user.role, 'finance.view') && (
          <Section title="آخر العمليات المالية" icon={<Coins size={17} className="text-gold-600" />}>
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {payments.map((p) => (
                <li key={String(p.id)} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="text-sm font-bold text-ink-800 dark:text-ink-100">{String(p.student_name)}</div>
                    <div className="text-xs text-ink-400" dir="ltr">{String(p.receipt_number)} • {fmtDateShort(String(p.paid_at))}</div>
                  </div>
                  <span className="badge-green">{fmtMoney(Number(p.amount), cur)}</span>
                </li>
              ))}
              {!payments.length && <li className="py-6 text-center text-sm text-ink-400">لا توجد عمليات مالية بعد</li>}
            </ul>
          </Section>
        )}
        {can(user.role, 'students.view') && (
          <Section title="أحدث الطلاب المسجلين" icon={<UserPlus size={17} className="text-brand-700" />}>
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {newStudents.map((s) => (
                <li key={String(s.id)} className="flex items-center gap-3 py-2.5">
                  <Avatar name={String(s.name)} size={8} />
                  <div className="flex-1 min-w-0">
                    <Link href={`/staff/students/${s.id}`} className="text-sm font-bold text-ink-800 dark:text-ink-100 hover:text-brand-700">{String(s.name)}</Link>
                    <div className="text-xs text-ink-400">{String(s.branch_name ?? '—')} • {String(s.level_name ?? '—')} • {fmtDateShort(String(s.join_date))}</div>
                  </div>
                  <span className="badge-gray font-mono" dir="ltr">{String(s.student_number)}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}
        {apps.length > 0 && can(user.role, 'enrollment.view') && (
          <Section title="طلبات التسجيل الجديدة" icon={<FileSpreadsheet size={17} className="text-info-600" />} actions={<Link href="/staff/enrollment" className="text-xs font-bold text-brand-700 dark:text-brand-300 hover:underline">الكل</Link>}>
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {apps.map((a) => (
                <li key={String(a.id)} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="text-sm font-bold">{String(a.applicant_name)}</div>
                    <div className="text-xs text-ink-400">{String(a.branch_name ?? '—')} • {fmtDateShort(String(a.created_at))}</div>
                  </div>
                  <Badge tone="blue">جديد</Badge>
                </li>
              ))}
            </ul>
          </Section>
        )}
        {certReqs.length > 0 && can(user.role, 'certificates.view') && (
          <Section title="شهادات تنتظر الاعتماد" icon={<Award size={17} className="text-gold-600" />} actions={<Link href="/staff/certificates" className="text-xs font-bold text-brand-700 dark:text-brand-300 hover:underline">الكل</Link>}>
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {certReqs.map((r) => (
                <li key={String(r.id)} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="text-sm font-bold">{String(r.student_name)}</div>
                    <div className="text-xs text-ink-400">{String(r.reason ?? '').slice(0, 60)}</div>
                  </div>
                  <Badge tone="gold">بانتظار الاعتماد</Badge>
                </li>
              ))}
            </ul>
          </Section>
        )}
        {todaysTeachers.length > 0 && (
          <Section title="معلمو اليوم" icon={<Clock3 size={17} className="text-brand-700" />}>
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {todaysTeachers.map((t, i) => (
                <li key={i} className="flex items-center justify-between py-2.5">
                  <span className="text-sm font-bold">{String(t.name)}</span>
                  <span className="text-xs text-ink-400">{String(t.classes_count)} حصص — {String(t.times ?? '').split(',').map((x) => x.slice(0, 5)).join('، ')}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </div>
  );
}

function ReceiptIcon() { return <Wallet size={14} />; }

function UpcomingTable({ rows }: { rows: Record<string, unknown>[] }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-ink-400">لا توجد حصص قادمة مجدولة</p>;
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full">
        <thead><tr><th className="th">الحلقة</th><th className="th">المعلم</th><th className="th">التاريخ</th><th className="th">التوقيت</th><th className="th">الحالة</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={String(r.id)} className="table-row">
              <td className="td"><Link href={`/staff/classes/${r.id}`} className="font-bold hover:text-brand-700">{String(r.halaqa_name ?? r.title)}</Link></td>
              <td className="td">{String(r.teacher_name ?? '—')}</td>
              <td className="td">{fmtDateShort(String(r.session_date))}</td>
              <td className="td" dir="ltr">{fmtTime(String(r.start_time))} - {fmtTime(String(r.end_time))}</td>
              <td className="td"><Badge tone="blue">مجدولة</Badge></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
