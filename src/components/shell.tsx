'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Bell, Menu, X, LogOut, MoreHorizontal } from 'lucide-react';
import { ThemeToggle } from './client-ui';
import { useConfirm } from './client-ui';
import { Avatar } from './ui';

export type NavItem = { href: string; label: string; icon: React.ReactNode; badge?: number; inBottom?: boolean };
export type ShellUser = { name: string; roleLabel: string; branchLabel?: string };

export function AppShell({ user, nav, unread, children }: { user: ShellUser; nav: NavItem[]; unread: number; children: React.ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const router = useRouter();
  const confirm = useConfirm();

  useEffect(() => { setSidebarOpen(false); setMoreOpen(false); }, [pathname]);

  const isActive = (href: string) => pathname === href || (href !== '/' && pathname.startsWith(href + '/'));
  const bottomItems = nav.filter((n) => n.inBottom).slice(0, 4);
  const moreItems = nav.filter((n) => !bottomItems.includes(n));
  const logout = async () => {
    if (await confirm({ title: 'تسجيل الخروج؟', message: 'سيتم إنهاء جلستك الحالية.', danger: true, confirmText: 'خروج' })) {
      await fetch('/api/auth/logout', { method: 'POST' });
      try { sessionStorage.removeItem('jeel_t'); localStorage.removeItem('jeel_t'); } catch {}
      window.location.assign('/login');
      router.refresh();
    }
  };

  const NavList = ({ compact }: { compact?: boolean }) => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {nav.map((item) => (
        <Link key={item.href} href={item.href} className={`nav-item ${isActive(item.href) ? 'nav-item-active' : ''} ${compact ? 'justify-center' : ''}`} title={item.label}>
          {item.icon}
          {!compact && <span className="flex-1">{item.label}</span>}
          {!compact && !!item.badge && (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-danger-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{item.badge}</span>
          )}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col border-e border-ink-100 bg-surface dark:border-ink-700 dark:bg-ink-800 lg:flex no-print">
        <BrandBlock />
        <NavList />
        <SidebarFooter user={user} onLogout={logout} />
      </aside>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-900/50" onClick={() => setSidebarOpen(false)} />
          <aside className="modal-pop absolute inset-y-0 start-0 flex w-72 flex-col border-e border-ink-100 bg-surface dark:border-ink-700 dark:bg-ink-800">
            <div className="flex items-center justify-between pe-3">
              <BrandBlock />
              <button className="btn-icon" onClick={() => setSidebarOpen(false)}><X size={18} /></button>
            </div>
            <NavList />
            <SidebarFooter user={user} onLogout={logout} />
          </aside>
        </div>
      )}

      {/* Topbar */}
      <div className="lg:ps-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink-100 bg-surface/90 px-4 backdrop-blur dark:border-ink-700 dark:bg-ink-900/90 md:px-6 no-print">
          <button className="btn-icon lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="القائمة"><Menu size={20} /></button>
          <div className="flex-1" />
          <Link href={nav[0]?.href ?? '/'} className="btn-icon relative" aria-label="الإشعارات">
            <Bell size={19} />
            {unread > 0 && <span className="absolute -top-0.5 -end-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-500 px-1 text-[10px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>}
          </Link>
          <ThemeToggle />
          <div className="flex items-center gap-2.5 border-s border-ink-100 ps-3 dark:border-ink-700">
            <Avatar name={user.name} size={8} />
            <div className="hidden sm:block leading-tight">
              <div className="text-sm font-bold text-ink-900 dark:text-ink-50">{user.name}</div>
              <div className="text-[11px] text-ink-400">{user.roleLabel}{user.branchLabel ? ` — ${user.branchLabel}` : ''}</div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 pb-24 md:px-6 lg:pb-8">{children}</main>
      </div>

      {/* Bottom nav (mobile) */}
      <nav className="fixed bottom-0 inset-x-0 z-40 flex border-t border-ink-100 bg-surface/95 backdrop-blur dark:border-ink-700 dark:bg-ink-900/95 lg:hidden no-print">
        {bottomItems.map((item) => (
          <Link key={item.href} href={item.href} className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold ${isActive(item.href) ? 'text-brand-700 dark:text-brand-300' : 'text-ink-400'}`}>
            {item.icon}
            {item.label}
            {!!item.badge && <span className="absolute top-1.5 end-1/2 translate-x-4 h-4 min-w-4 rounded-full bg-danger-500 px-1 text-[9px] text-white flex items-center justify-center">{item.badge}</span>}
          </Link>
        ))}
        <button onClick={() => setMoreOpen(!moreOpen)} className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold text-ink-400">
          <MoreHorizontal size={20} />
          المزيد
        </button>
      </nav>
      {moreOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-0 bg-ink-900/40" />
          <div className="modal-pop absolute bottom-16 inset-x-3 rounded-2xl border border-ink-100 bg-surface p-3 shadow-pop dark:border-ink-700 dark:bg-ink-800">
            <div className="grid grid-cols-3 gap-1">
              {moreItems.map((item) => (
                <Link key={item.href} href={item.href} className="flex flex-col items-center gap-1.5 rounded-xl p-3 text-center text-[11px] font-semibold text-ink-600 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-ink-700/60">
                  <span className={isActive(item.href) ? 'text-brand-700 dark:text-brand-300' : 'text-ink-400'}>{item.icon}</span>
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BrandBlock() {
  return (
    <Link href="/" className="flex items-center gap-3 border-b border-ink-100 px-5 py-4 dark:border-ink-700">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-700 text-gold-400 text-xl font-black shadow-pop">ق</span>
      <div className="leading-tight">
        <div className="font-extrabold text-ink-900 dark:text-ink-50">جيل القرآن</div>
        <div className="text-[10px] text-ink-400">Jeel Al-Quran</div>
      </div>
    </Link>
  );
}

function SidebarFooter({ user, onLogout }: { user: ShellUser; onLogout: () => void }) {
  return (
    <div className="border-t border-ink-100 p-4 dark:border-ink-700">
      <div className="flex items-center gap-2">
        <button onClick={onLogout} className="btn-outline btn-sm flex-1"><LogOut size={14} /> تسجيل الخروج</button>
      </div>
      <p className="mt-3 text-center text-[10px] leading-relaxed text-ink-400">«جيل يتلو القرآن، ويتعلمه، ويعمل به»</p>
    </div>
  );
}
