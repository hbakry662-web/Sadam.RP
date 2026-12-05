import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { get } from '@/lib/db';
import { AppShell, type NavItem } from '@/components/shell';
import { ConfirmProvider } from '@/components/client-ui';
import {
  LayoutDashboard, CalendarDays, Users, Mic, BookOpen, ClipboardList, BarChart3, Bell, MessagesSquare, UserCircle,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'teacher') {
    redirect(user.role === 'student' ? '/student' : user.role === 'parent' ? '/parent' : '/staff');
  }
  const pendingAudio = get<{ c: number }>("SELECT COUNT(*) c FROM audio_records WHERE teacher_id = ? AND status IN ('new','in_review')", [user.teacher_id])?.c ?? 0;
  const unread = get<{ c: number }>('SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND read = 0', [user.id])?.c ?? 0;

  const nav: NavItem[] = [
    { href: '/teacher', label: 'الرئيسية', icon: <LayoutDashboard size={19} />, inBottom: true },
    { href: '/teacher/classes', label: 'حصصي', icon: <CalendarDays size={19} />, inBottom: true },
    { href: '/teacher/students', label: 'طلابي', icon: <Users size={19} />, inBottom: true },
    { href: '/teacher/recitations', label: 'التسميع', icon: <Mic size={19} />, badge: pendingAudio, inBottom: true },
    { href: '/teacher/assignments', label: 'الواجبات', icon: <BookOpen size={19} /> },
    { href: '/teacher/assessments', label: 'التقييمات', icon: <ClipboardList size={19} /> },
    { href: '/teacher/reports', label: 'تقاريري', icon: <BarChart3 size={19} /> },
    { href: '/teacher/notifications', label: 'التنبيهات', icon: <Bell size={19} /> },
    { href: '/teacher/messages', label: 'الرسائل', icon: <MessagesSquare size={19} /> },
    { href: '/teacher/account', label: 'حسابي', icon: <UserCircle size={19} /> },
  ];

  return (
    <ConfirmProvider>
      <AppShell user={{ name: user.name, roleLabel: 'معلم' }} nav={nav} unread={unread}>
        {children}
      </AppShell>
    </ConfirmProvider>
  );
}

