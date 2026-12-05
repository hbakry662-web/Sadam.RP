import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';
import { today } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'finance.view')) return apiError('ليس لديك صلاحية', 403);
  const url = new URL(req.url);
  const student = url.searchParams.get('student');
  const params: unknown[] = [];
  let where = '1=1';
  if (student) { where += ' AND inv.student_id = ?'; params.push(Number(student)); }
  if (user.role === 'branch_manager' && user.branch_id) { where += ' AND s.branch_id = ?'; params.push(user.branch_id); }
  if (user.role === 'parent' && user.parent_id) { where += ' AND inv.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)'; params.push(user.parent_id); }
  if (user.role === 'student' && user.student_id) { where += ' AND inv.student_id = ?'; params.push(user.student_id); }
  const rows = (await import('@/lib/db')).query(
    `SELECT inv.*, u.name as student_name,
      (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.invoice_id = inv.id) as paid
     FROM invoices inv JOIN students s ON s.id = inv.student_id JOIN users u ON u.id = s.user_id
     WHERE ${where} ORDER BY inv.issue_date DESC, inv.id DESC LIMIT 300`, params);
  return json({ rows });
}

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'finance.manage')) return apiError('ليس لديك صلاحية مالية', 403);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const sid = Number(b.student_id);
  const amount = Number(b.amount);
  if (!sid) return apiError('يجب تحديد الطالب');
  if (!isFinite(amount) || amount <= 0) return apiError('مبلغ الفاتورة غير صحيح');
  const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [sid]);
  if (!st) return apiError('الطالب غير موجود', 404);
  const discount = Number(b.discount) || 0;
  const total = Math.max(0, amount - discount);
  const number = `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-8)}`;
  const id = run(`INSERT INTO invoices(invoice_number, student_id, subscription_id, amount, discount, total, currency, status, due_date, issue_date, notes, created_by)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    [number, sid, Number(b.subscription_id) || null, amount, discount, total, String(b.currency ?? 'EGP').slice(0, 8),
     'unpaid', String(b.due_date ?? '').slice(0, 10) || null, today(), String(b.notes ?? '').slice(0, 300) || null, user.id]).lastInsertRowid;
  run('INSERT INTO invoice_items(invoice_id, description, amount) VALUES(?,?,?)', [id, String(b.description ?? 'رسوم الاشتراك التعليمي').slice(0, 200), amount]);
  if (discount) run('INSERT INTO invoice_items(invoice_id, description, amount) VALUES(?,?,?)', [id, 'خصم', -discount]);
  audit(user, 'invoice.create', 'invoice', id, { number, total });
  notify([st.user_id], 'invoice', 'فاتورة جديدة', `تم إصدار فاتورة ${number} بمبلغ ${total} — راجع صفحة المدفوعات`, '/parent/payments', 'invoice', id);
  const parents = (await import('@/lib/db')).query<{ user_id: number }>('SELECT u.user_id FROM student_parents sp JOIN parents p ON p.id = sp.parent_id JOIN users u ON u.id = p.user_id WHERE sp.student_id = ?', [sid]);
  notify(parents.map((p) => p.user_id), 'invoice', 'فاتورة جديدة لابنك', `فاتورة ${number} بمبلغ ${total}`, '/parent/payments', 'invoice', id);
  return json({ id, number, total }, 201);
}
