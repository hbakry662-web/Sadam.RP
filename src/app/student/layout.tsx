import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { get } from '@/lib/db';
import { AppShell, type NavItem } from '@/components/shell';
import { ConfirmProvider } from '@/components/client-ui';
import {
  LayoutDashboard, CalendarDays, Mic, BookOpen, BarChart3, Library, Award, Bell, MessagesSquare, UserCircle,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'student') {
    redirect(user.role === 'parent' ? '/parent' : user.role === 'teacher' ? '/teacher' : '/staff');
  }
  const unread = get<{ c: number }>('SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND read = 0', [user.id])?.c ?? 0;

  const nav: NavItem[] = [
    { href: '/student', label: 'الرئيسية', icon: <LayoutDashboard size={19} />, inBottom: true },
    { href: '/student/recitations', label: 'تسميعي', icon: <Mic size={19} />, inBottom: true },
    { href: '/student/assignments', label: 'واجباتي', icon: <BookOpen size={19} />, inBottom: true },
    { href: '/student/classes', label: 'حصصي', icon: <CalendarDays size={19} /> },
    { href: '/student/results', label: 'نتائجي', icon: <BarChart3 size={19} /> },
    { href: '/student/materials', label: 'المكتبة', icon: <Library size={19} /> },
    { href: '/student/certificates', label: 'شهاداتي', icon: <Award size={19} /> },
    { href: '/student/notifications', label: 'الإشعارات', icon: <Bell size={19} /> },
    { href: '/student/messages', label: 'الرسائل', icon: <MessagesSquare size={19} /> },
    { href: '/student/account', label: 'حسابي', icon: <UserCircle size={19} /> },
  ];

  return (
    <ConfirmProvider>
      <AppShell user={{ name: user.name, roleLabel: 'طالب' }} nav={nav} unread={unread}>
        {children}
      </AppShell>
    </ConfirmProvider>
  );
}
