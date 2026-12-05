import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { can, STAFF_ROLES, ROLE_LABEL, type Perm } from '@/lib/rbac';
import { get, setting } from '@/lib/db';
import { AppShell, type NavItem } from '@/components/shell';
import { ConfirmProvider } from '@/components/client-ui';
import {
  LayoutDashboard, Users, GraduationCap, CircleDot, CalendarDays, CalendarClock, Building2,
  Wallet, ReceiptText, BarChart3, ClipboardCheck, ClipboardList, Mic, Award, FolderOpen,
  BellRing, Bell, MessagesSquare, UserCog, Settings, ScrollText, FileInput, BookOpen, UserPlus,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!STAFF_ROLES.includes(user.role)) {
    redirect(user.role === 'teacher' ? '/teacher' : user.role === 'student' ? '/student' : '/parent');
  }
  const alertsOpen = can(user.role, 'alerts.view') ? get<{ c: number }>("SELECT COUNT(*) c FROM system_alerts WHERE status = 'new'")?.c ?? 0 : 0;
  const unread = get<{ c: number }>('SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND read = 0', [user.id])?.c ?? 0;
  const branchLabel = user.branch_id ? setting('institution_name', '') && (get<{ name: string }>('SELECT name FROM branches WHERE id = ?', [user.branch_id])?.name ?? '') : undefined;

  const item = (href: string, label: string, icon: React.ReactNode, perm?: Perm, badge?: number, inBottom?: boolean): NavItem | null =>
    (!perm || can(user.role, perm)) ? { href: `/staff/${href}`, label, icon, badge, inBottom } : null;

  const nav: NavItem[] = [
    item('', 'الرئيسية', <LayoutDashboard size={19} />, 'dashboard.view', undefined, true),
    item('schedule', 'الجداول', <CalendarClock size={19} />, 'schedule.view', undefined, true),
    item('classes', 'الحصص والحلقات', <CalendarDays size={19} />, 'classes.view', undefined, true),
    item('students', 'الطلاب', <Users size={19} />, 'students.view', undefined, true),
    item('teachers', 'المعلمون', <GraduationCap size={19} />, 'teachers.view'),
    item('halaqat', 'الحلقات', <CircleDot size={19} />, 'halaqat.view'),
    item('finance', 'الحسابات المالية', <Wallet size={19} />, 'finance.view'),
    item('reports', 'التقارير', <BarChart3 size={19} />, 'reports.view'),
    item('exams', 'الاختبارات', <ClipboardCheck size={19} />, 'exams.view'),
    item('assessments', 'التقييمات الدورية', <ClipboardList size={19} />, 'assessments.view'),
    item('recitations', 'أرشيف التسميع', <Mic size={19} />, 'recitations.view'),
    item('assignments', 'الواجبات', <BookOpen size={19} />, 'assignments.view'),
    item('materials', 'المحتوى التعليمي', <FolderOpen size={19} />, 'materials.view'),
    item('certificates', 'الشهادات', <Award size={19} />, 'certificates.view'),
    item('enrollment', 'طلبات التسجيل', <FileInput size={19} />, 'enrollment.view'),
    item('branches', 'الفروع', <Building2 size={19} />, 'branches.view'),
    item('alerts', 'التنبيهات الذكية', <BellRing size={19} />, 'alerts.view', alertsOpen),
    item('notifications', 'الإشعارات', <Bell size={19} />),
    item('messages', 'الرسائل', <MessagesSquare size={19} />),
    item('users', 'المستخدمون والصلاحيات', <UserCog size={19} />, 'users.manage'),
    item('audit', 'سجل العمليات', <ScrollText size={19} />, 'audit.view'),
    item('settings', 'الإعدادات', <Settings size={19} />, 'settings.manage'),
  ].filter(Boolean) as NavItem[];

  return (
    <ConfirmProvider>
      <AppShell
        user={{ name: user.name, roleLabel: ROLE_LABEL[user.role], branchLabel: user.role === 'branch_manager' ? branchLabel : undefined }}
        nav={nav}
        unread={unread}
      >
        {children}
      </AppShell>
    </ConfirmProvider>
  );
}

