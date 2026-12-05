import Link from 'next/link';
import { get, query, setting } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader, Section, StatCard } from '@/components/ui';
import { TrendChart, BarsChart } from '@/components/charts';
import { monthlyFinance } from '@/lib/queries';
import { fmtDateShort, fmtMoney, SUB_PERIODS } from '@/lib/utils';
import { Wallet, ArrowUpRight, Receipt, Ban, FileText, Coins } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function FinanceHome() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'finance.view')) redirect('/staff');
  const cur = setting('currency', 'EGP');
  const s = (sql: string, p: unknown[] = []): number => get<{ c: number }>(sql, p)?.c ?? 0;
  const n = (sql: string, p: unknown[] = []): number => get<{ v: number }>(sql, p)?.v ?? 0;
  const revenue = n('SELECT COALESCE(SUM(amount),0) v FROM payments');
  const expenses = n('SELECT COALESCE(SUM(amount),0) v FROM expenses');
  const outstanding = n("SELECT COALESCE(SUM(total),0) v FROM invoices WHERE status IN ('unpaid','partial')");
  const overdue = query(
    `SELECT inv.id, inv.invoice_number, inv.total, inv.due_date, u.name as student_name FROM invoices inv
     JOIN students st ON st.id = inv.student_id JOIN users u ON u.id = st.user_id
     WHERE inv.status IN ('unpaid','partial') AND inv.due_date IS NOT NULL AND inv.due_date < date('now') ORDER BY inv.due_date LIMIT 8`);
  const subsActive = s("SELECT COUNT(*) c FROM subscriptions WHERE status='active'");
  const subsExpired = s("SELECT COUNT(*) c FROM subscriptions WHERE status='expired'");
  const latest = query(
    `SELECT p.*, u.name as student_name FROM payments p JOIN students st ON st.id = p.student_id JOIN users u ON u.id = st.user_id
     ORDER BY p.paid_at DESC, p.id DESC LIMIT 8`);
  const teacherDues = s("SELECT COUNT(*) c FROM teacher_payments WHERE status='due'");

  return (
    <div>
      <PageHeader title="الحسابات المالية" subtitle="الإيرادات، المصروفات، الاشتراكات، الفواتير والمتأخرات" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="إجمالي الإيرادات" value={fmtMoney(revenue, cur)} icon={<Coins size={17} />} tone="green" />
        <StatCard label="إجمالي المصروفات" value={fmtMoney(expenses, cur)} icon={<Ban size={17} />} tone="red" />
        <StatCard label="صافي الدخل" value={fmtMoney(revenue - expenses, cur)} icon={<ArrowUpRight size={17} />} tone={revenue - expenses >= 0 ? 'green' : 'red'} />
        <StatCard label="المبالغ المستحقة" value={fmtMoney(outstanding, cur)} icon={<Wallet size={17} />} tone={outstanding > 0 ? 'red' : 'green'} />
        <StatCard label="الاشتراكات النشطة" value={subsActive} icon={<BadgeIcon />} />
        <StatCard label="الاشتراكات المنتهية" value={subsExpired} icon={<BadgeIcon />} tone="gray" />
        <StatCard label="مدفوعات متأخرة" value={overdue.length} icon={<Receipt size={17} />} tone={overdue.length ? 'red' : 'green'} />
        <StatCard label="مستحقات معلمين معلقة" value={teacherDues} icon={<Coins size={17} />} tone={teacherDues ? 'gold' : 'green'} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <Section title="الإيرادات والمصروفات (8 أشهر)">
          <TrendChart data={monthlyFinance(8)} keys={[{ key: 'revenue', label: 'إيرادات' }, { key: 'expenses', label: 'مصروفات', color: '#C25A45' }]} />
        </Section>
        <Section title="روابط سريعة">
          <div className="grid grid-cols-2 gap-3">
            <Link href="/staff/finance/invoices" className="btn-outline justify-start"><FileText size={16} /> الفواتير</Link>
            <Link href="/staff/finance/payments" className="btn-outline justify-start"><Receipt size={16} /> المدفوعات</Link>
            <Link href="/staff/finance/expenses" className="btn-outline justify-start"><Ban size={16} /> المصروفات</Link>
            <Link href="/staff/finance/subscriptions" className="btn-outline justify-start"><BadgeIcon /> الاشتراكات</Link>
            <Link href="/staff/finance/plans" className="btn-outline justify-start"><Coins size={16} /> الباقات</Link>
            {can(user.role, 'finance.teacher_payments') && <Link href="/staff/finance/teacher-payments" className="btn-outline justify-start"><ArrowUpRight size={16} /> مستحقات المعلمين</Link>}
            <Link href="/staff/reports" className="btn-outline justify-start">التقارير المالية</Link>
          </div>
        </Section>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Section title="متأخرات مالية">
          {overdue.length ? (
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {overdue.map((o) => (
                <li key={String(o.id)} className="flex items-center justify-between py-2.5 text-sm">
                  <div><b>{String(o.student_name)}</b> <span className="text-xs text-ink-400" dir="ltr">{String(o.invoice_number)}</span></div>
                  <div className="text-xs text-danger-600">{fmtMoney(Number(o.total), cur)} — استحقاق {fmtDateShort(String(o.due_date))}</div>
                </li>
              ))}
            </ul>
          ) : <p className="py-6 text-center text-sm text-ok-600">لا توجد متأخرات — الحمد لله ✓</p>}
        </Section>
        <Section title="آخر المدفوعات">
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {latest.map((p) => (
              <li key={String(p.id)} className="flex items-center justify-between py-2.5 text-sm">
                <div><b>{String(p.student_name)}</b> <span className="text-xs text-ink-400" dir="ltr">{String(p.receipt_number)}</span></div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-ink-400">{fmtDateShort(String(p.paid_at))}</span>
                  <span className="badge-green">{fmtMoney(Number(p.amount), cur)}</span>
                </div>
              </li>
            ))}
            {!latest.length && <li className="py-6 text-center text-sm text-ink-400">لا توجد مدفوعات بعد</li>}
          </ul>
        </Section>
      </div>
    </div>
  );
}

function BadgeIcon() { return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/></svg>; }
