import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { get, setting, query } from '@/lib/db';
import { LoginForm } from './login-form';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const user = await currentUser();
  if (user) redirect('/');
  const demo = setting('demo_mode', '0') === '1';
  const accounts = demo
    ? query<{ email: string; role: string }>(
        `SELECT email, role FROM users WHERE email LIKE '%@jeel.demo' AND role IN ('super_admin','admin','supervisor','accountant','branch_manager','teacher','student','parent')
         AND email IN ('admin@jeel.demo','management@jeel.demo','supervisor@jeel.demo','finance@jeel.demo','branch@jeel.demo','teacher1@jeel.demo','student1@jeel.demo','parent@jeel.demo')
         ORDER BY CASE role WHEN 'super_admin' THEN 1 WHEN 'admin' THEN 2 WHEN 'supervisor' THEN 3 WHEN 'accountant' THEN 4 WHEN 'branch_manager' THEN 5 WHEN 'teacher' THEN 6 WHEN 'student' THEN 7 ELSE 8 END`)
    : [];
  const name = setting('institution_name', 'جيل القرآن');
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-brand-800 text-white p-10 relative overflow-hidden">
        <div className="absolute -top-24 -start-24 h-96 w-96 rounded-full bg-brand-700/50 blur-3xl" />
        <div className="absolute bottom-0 end-0 h-72 w-72 rounded-full bg-gold-500/10 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-500 text-brand-900 text-2xl font-black shadow-pop">ق</span>
            <div>
              <div className="text-2xl font-extrabold">{name}</div>
              <div className="text-sm text-brand-200">Jeel Al-Quran Management System</div>
            </div>
          </div>
        </div>
        <div className="relative max-w-md">
          <p className="font-quran text-3xl leading-relaxed text-gold-400">«جيل يتلو القرآن، ويتعلمه، ويعمل به»</p>
          <p className="mt-6 text-brand-100 leading-relaxed">
            نظام متكامل لإدارة المؤسسات التعليمية القرآنية: الحلقات والحصص، الحفظ والمراجعة والتسميع،
            الحسابات المالية، الشهادات الإلكترونية، والتنبيهات الذكية — في مكان واحد.
          </p>
        </div>
        <div className="relative text-xs text-brand-300">© {new Date().getFullYear()} {name}</div>
      </div>
      <div className="flex items-center justify-center p-6 bg-ink-50 dark:bg-ink-900">
        <LoginForm accounts={accounts} />
      </div>
    </div>
  );
}
