import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { get } from '@/lib/db';
import { AppShell, type NavItem } from '@/components/shell';
import { ConfirmProvider } from '@/components/client-ui';
import {
  LayoutDashboard, Users, Mic, BookOpen, Wallet, Award, Bell, MessagesSquare, UserCircle,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function ParentLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'parent') {
    redirect(user.role === 'student' ? '/student' : user.role === 'teacher' ? '/teacher' : '/staff');
  }
  const unread = get<{ c: number }>('SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND read = 0', [user.id])?.c ?? 0;

  const nav: NavItem[] = [
    { href: '/parent', label: 'الرئيسية', icon: <LayoutDashboard size={19} />, inBottom: true },
    { href: '/parent/children', label: 'أبنائي', icon: <Users size={19} />, inBottom: true },
    { href: '/parent/progress', label: 'نتائجهم', icon: <BookOpen size={19} /> },
    { href: '/parent/recitations', label: 'تسميعهم', icon: <Mic size={19} /> },
    { href: '/parent/assignments', label: 'واجباتهم', icon: <BookOpen size={19} /> },
    { href: '/parent/finance', label: 'المالية', icon: <Wallet size={19} /> },
    { href: '/parent/certificates', label: 'شهاداتهم', icon: <Award size={19} /> },
    { href: '/parent/notifications', label: 'الإشعارات', icon: <Bell size={19} /> },
    { href: '/parent/messages', label: 'الرسائل', icon: <MessagesSquare size={19} /> },
    { href: '/parent/account', label: 'حسابي', icon: <UserCircle size={19} /> },
  ];

  return (
    <ConfirmProvider>
      <AppShell user={{ name: user.name, roleLabel: 'ولي أمر' }} nav={nav} unread={unread}>
        {children}
      </AppShell>
    </ConfirmProvider>
  );
}
