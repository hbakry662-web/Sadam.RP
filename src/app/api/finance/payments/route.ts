import { NextRequest } from 'next/server';
import { query, get, run, setting } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'finance.view') && user.role !== 'parent') return apiError('ليس لديك صلاحية', 403);
  const url = new URL(req.url);
  const student = url.searchParams.get('student');
  const params: unknown[] = [];
  let where = '1=1';
  if (student) { where += ' AND p.student_id = ?'; params.push(Number(student)); }
  if (user.role === 'parent' && user.parent_id) { where += ' AND p.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)'; params.push(user.parent_id); }
  if (user.role === 'branch_manager' && user.branch_id) { where += ' AND s.branch_id = ?'; params.push(user.branch_id); }
  const rows = query(
    `SELECT p.*, u.name as student_name, u2.name as received_by_name, inv.invoice_number
     FROM payments p JOIN students s ON s.id = p.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN users u2 ON u2.id = p.received_by LEFT JOIN invoices inv ON inv.id = p.invoice_id
     WHERE ${where} ORDER BY p.paid_at DESC, p.id DESC LIMIT 300`, params);
  return json({ rows });
}

/** تسجيل دفعة (حسابات) — يحدث حالة الفاتورة والاشتراك ويصدر إيصالًا */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'finance.manage')) return apiError('ليس لديك صلاحية مالية', 403);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const sid = Number(b.student_id);
  const amount = Number(b.amount);
  if (!sid) return apiError('يجب تحديد الطالب');
  if (!isFinite(amount) || amount <= 0) return apiError('مبلغ الدفعة غير صحيح');
  const st = get<{ user_id: number; branch_id: number | null }>('SELECT user_id, branch_id FROM students WHERE id = ?', [sid]);
  if (!st) return apiError('الطالب غير موجود', 404);
  if (user.role === 'branch_manager' && user.branch_id && st.branch_id !== user.branch_id) return apiError('الطالب خارج نطاق فرعك', 403);

  const invoiceId = Number(b.invoice_id) || null;
  let currency = String(b.currency ?? '').slice(0, 8) || setting('currency', 'EGP');
  let subscriptionId: number | null = null;
  if (invoiceId) {
    const inv = get<{ student_id: number; currency: string; subscription_id: number | null; total: number; status: string }>(
      'SELECT student_id, currency, subscription_id, total, status FROM invoices WHERE id = ?', [invoiceId]);
    if (!inv) return apiError('الفاتورة غير موجودة', 404);
    if (inv.student_id !== sid) return apiError('الفاتورة لا تخص هذا الطالب', 409);
    if (inv.status === 'void') return apiError('الفاتورة ملغاة ولا يمكن التحصيل عليها', 409);
    currency = inv.currency || currency;
    subscriptionId = inv.subscription_id;
  }

  // رقم إيصال فريد RCP-XXXXXXXXX
  let receipt = '';
  for (let i = 0; i < 5; i++) {
    const candidate = `RCP-${String(Date.now()).slice(-9)}${i ? String(i) : ''}`;
    if (!get('SELECT id FROM payments WHERE receipt_number = ?', [candidate])) { receipt = candidate; break; }
  }
  if (!receipt) receipt = `RCP-${Date.now()}`;

  const method = ['cash', 'bank', 'wallet', 'other'].includes(String(b.method)) ? String(b.method) : 'cash';
  const id = run(
    `INSERT INTO payments(receipt_number, invoice_id, student_id, subscription_id, amount, method, paid_at, currency, note, received_by)
     VALUES(?,?,?,?,?,?,datetime('now'),?,?,?)`,
    [receipt, invoiceId, sid, Number(b.subscription_id) || subscriptionId, amount, method, currency, String(b.note ?? '').slice(0, 300) || null, user.id]).lastInsertRowid;

  // تحديث حالة الفاتورة حسب إجمالي المسدد
  if (invoiceId) {
    const inv = get<{ total: number }>('SELECT total FROM invoices WHERE id = ?', [invoiceId])!;
    const paid = get<{ sum: number }>('SELECT COALESCE(SUM(amount),0) sum FROM payments WHERE invoice_id = ?', [invoiceId])!.sum;
    const status = Number(paid) >= Number(inv.total) ? 'paid' : Number(paid) > 0 ? 'partial' : 'unpaid';
    run('UPDATE invoices SET status = ? WHERE id = ?', [status, invoiceId]);
    if (subscriptionId) {
      const sub = get<{ end_date: string }>('SELECT end_date FROM subscriptions WHERE id = ?', [subscriptionId]);
      if (sub) {
        const expired = new Date(sub.end_date + 'Z').getTime() < Date.now();
        run("UPDATE subscriptions SET payment_status = ? WHERE id = ?", [status === 'paid' ? 'paid' : status, subscriptionId]);
        void expired;
      }
    }
  }

  audit(user, 'payment.record', 'payment', id, { receipt, amount, invoice_id: invoiceId, method });

  // إشعار الطالب وولي الأمر
  const notifUsers: number[] = [];
  if (st.user_id) notifUsers.push(st.user_id);
  for (const p of query<{ user_id: number }>(
    'SELECT p.user_id FROM student_parents sp JOIN parents p ON p.id = sp.parent_id WHERE sp.student_id = ?', [sid])) {
    if (p.user_id) notifUsers.push(p.user_id);
  }
  notify([...new Set(notifUsers)], 'payment', 'تم تسجيل دفعة', `استلمنا دفعة بمبلغ ${amount} ${currency} — إيصال ${receipt}`, '/parent/finance', 'payment', id);

  return json({ ok: true, id, receipt }, 201);
}
