import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { PageHeader, Section, Badge, EmptyState, StatCard } from '@/components/ui';
import { fmtDateShort, fmtMoney, PAY_METHODS } from '@/lib/utils';
import { currency } from '@/lib/queries';
import { Wallet, ReceiptText, CalendarClock } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function ParentFinancePage() {
  const user = await currentUser();
  if (!user || !user.parent_id) redirect('/login');
  const cur = currency();
  const invoices = query(
    `SELECT inv.*, u.name as student_name, (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.invoice_id = inv.id) as paid
     FROM invoices inv JOIN students s ON s.id = inv.student_id JOIN users u ON u.id = s.user_id
     WHERE inv.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)
     ORDER BY inv.issue_date DESC LIMIT 60`, [user.parent_id]);
  const payments = query(
    `SELECT p.*, u.name as student_name FROM payments p JOIN students s ON s.id = p.student_id JOIN users u ON u.id = s.user_id
     WHERE p.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)
     ORDER BY p.paid_at DESC LIMIT 60`, [user.parent_id]);
  const subs = query(
    `SELECT sub.*, u.name as student_name, pl.name as plan_name FROM subscriptions sub
     JOIN students s ON s.id = sub.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN subscription_plans pl ON pl.id = sub.plan_id
     WHERE sub.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)
     ORDER BY sub.end_date DESC LIMIT 60`, [user.parent_id]);
  const outstanding = invoices.reduce((a, inv) => a + Math.max(0, Number(inv.total) - Number(inv.paid)), 0);
  const paidTotal = payments.reduce((a, p) => a + Number(p.amount), 0);
  const activeSubs = subs.filter((x) => x.status === 'active').length;
  return (
    <div>
      <PageHeader title="المالية" subtitle="فواتير أبنائك وسجل مدفوعاتهم واشتراكاتهم — للدفع أو الاستفسار تواصل مع قسم الحسابات" />
      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard label="إجمالي المستحق" value={fmtMoney(outstanding, cur)} icon={<Wallet size={17} />} tone={outstanding ? 'gold' : 'green'} />
        <StatCard label="إجمالي المسدد" value={fmtMoney(paidTotal, cur)} icon={<ReceiptText size={17} />} tone="green" />
        <StatCard label="اشتراكات نشطة" value={activeSubs} icon={<CalendarClock size={17} />} tone="blue" />
      </div>
      <div className="space-y-4">
        <Section title="الفواتير">
          {invoices.length ? (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead><tr><th className="th text-start">رقم الفاتورة</th><th className="th text-start">الابن</th><th className="th text-start">الإجمالي</th><th className="th text-start">المسدد</th><th className="th text-start">الاستحقاق</th><th className="th text-start">الحالة</th></tr></thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={String(inv.id)} className="table-row">
                      <td className="td" dir="ltr">{String(inv.invoice_number)}</td>
                      <td className="td font-bold">{String(inv.student_name)}</td>
                      <td className="td">{fmtMoney(Number(inv.total), String(inv.currency))}</td>
                      <td className="td">{fmtMoney(Number(inv.paid), String(inv.currency))}</td>
                      <td className="td">{inv.due_date ? fmtDateShort(String(inv.due_date)) : '—'}</td>
                      <td className="td"><Badge tone={inv.status === 'paid' ? 'green' : inv.status === 'partial' ? 'gold' : 'red'}>{inv.status === 'paid' ? 'مسددة' : inv.status === 'partial' ? 'جزئية' : 'غير مسددة'}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState title="لا فواتير" />}
        </Section>
        <Section title="سجل المدفوعات والإيصالات">
          {payments.length ? (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead><tr><th className="th text-start">الإيصال</th><th className="th text-start">الابن</th><th className="th text-start">المبلغ</th><th className="th text-start">الطريقة</th><th className="th text-start">التاريخ</th></tr></thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={String(p.id)} className="table-row">
                      <td className="td" dir="ltr">{String(p.receipt_number)}</td>
                      <td className="td font-bold">{String(p.student_name)}</td>
                      <td className="td">{fmtMoney(Number(p.amount), String(p.currency))}</td>
                      <td className="td">{PAY_METHODS[String(p.method)] ?? String(p.method)}</td>
                      <td className="td">{fmtDateShort(String(p.paid_at))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState title="لا مدفوعات مسجلة" />}
        </Section>
        <Section title="الاشتراكات">
          {subs.length ? (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead><tr><th className="th text-start">الابن</th><th className="th text-start">الباقة</th><th className="th text-start">القيمة</th><th className="th text-start">من</th><th className="th text-start">إلى</th><th className="th text-start">الحالة</th></tr></thead>
                <tbody>
                  {subs.map((sub) => (
                    <tr key={String(sub.id)} className="table-row">
                      <td className="td font-bold">{String(sub.student_name)}</td>
                      <td className="td">{String(sub.plan_name ?? '—')}</td>
                      <td className="td">{fmtMoney(Number(sub.amount), cur)}</td>
                      <td className="td">{fmtDateShort(String(sub.start_date))}</td>
                      <td className="td">{fmtDateShort(String(sub.end_date))}</td>
                      <td className="td"><Badge tone={sub.status === 'active' ? 'green' : 'gray'}>{sub.status === 'active' ? 'نشط' : String(sub.status)}</Badge> <Badge tone={sub.payment_status === 'paid' ? 'green' : sub.payment_status === 'partial' ? 'gold' : 'red'}>{sub.payment_status === 'paid' ? 'مسدد' : sub.payment_status === 'partial' ? 'جزئي' : 'غير مسدد'}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState title="لا اشتراكات" />}
        </Section>
      </div>
    </div>
  );
}
