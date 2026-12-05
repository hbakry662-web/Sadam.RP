import { NextRequest } from 'next/server';
import { get, query, run, setting } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

const STAFF = ['super_admin', 'admin', 'supervisor', 'accountant', 'branch_manager'];

/** هل يُسمح لـ from بالتواصل مع to وفق سياسة المراسلات؟ */
function contactAllowed(fromRole: string, toRole: string): boolean {
  if (STAFF.includes(fromRole)) return true;
  const pt = setting('messaging_parent_teacher', '1') === '1';
  const ts = setting('messaging_teacher_student', '1') === '1';
  if (fromRole === 'teacher') {
    return ['supervisor', 'admin', 'super_admin'].includes(toRole) || (ts && (toRole === 'student' || toRole === 'parent'));
  }
  if (fromRole === 'student') return ts && toRole === 'teacher';
  if (fromRole === 'parent') return ['admin', 'super_admin'].includes(toRole) || (pt && toRole === 'teacher');
  return false;
}

/** جهات الاتصال المسموح بها */
export async function GET() {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const rows = query<{ id: number; name: string; role: string }>(
    "SELECT id, name, role FROM users WHERE status = 'active' AND id != ? ORDER BY role, name", [user.id])
    .filter((r) => contactAllowed(user.role, r.role));
  return json({ rows });
}

/** إرسال رسالة — يبدأ محادثة جديدة أو يكمل محادثة قائمة */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const b = await req.json().catch(() => ({})) as { to?: number; body?: string; conversation_id?: number };
  const body = String(b.body ?? '').slice(0, 3000);
  if (!body.trim()) return apiError('الرسالة فارغة');

  let convId = Number(b.conversation_id) || null;
  if (convId) {
    const member = get('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?', [convId, user.id]);
    if (!member) return apiError('المحادثة غير موجودة أو لا تخصك', 403);
  } else {
    const to = Number(b.to);
    if (!to) return apiError('يجب تحديد المستلم');
    const target = get<{ role: string; status: string }>('SELECT role, status FROM users WHERE id = ?', [to]);
    if (!target || target.status !== 'active') return apiError('المستلم غير موجود', 404);
    if (!contactAllowed(user.role, target.role)) return apiError('لا يُسمح بالتواصل مع هذا المستخدم وفق سياسة المراسلات', 403);
    const existing = query<{ id: number }>(
      `SELECT c.id FROM conversations c
       JOIN conversation_participants a ON a.conversation_id = c.id AND a.user_id = ?
       JOIN conversation_participants b2 ON b2.conversation_id = c.id AND b2.user_id = ?
       WHERE (SELECT COUNT(*) FROM conversation_participants cp WHERE cp.conversation_id = c.id) = 2`, [user.id, to]);
    convId = existing[0]?.id ?? run('INSERT INTO conversations(created_at, last_message_at) VALUES(datetime(\'now\'), datetime(\'now\'))').lastInsertRowid;
    run('INSERT OR IGNORE INTO conversation_participants(conversation_id, user_id, last_read_at) VALUES(?,?,datetime(\'now\'))', [convId, user.id]);
    run('INSERT OR IGNORE INTO conversation_participants(conversation_id, user_id) VALUES(?,?)', [convId, to]);
  }
  run('INSERT INTO messages(conversation_id, sender_id, body) VALUES(?,?,?)', [convId, user.id, body]);
  run('UPDATE conversations SET last_message_at = datetime(\'now\') WHERE id = ?', [convId]);
  const others = query<{ user_id: number }>('SELECT user_id FROM conversation_participants WHERE conversation_id = ? AND user_id != ?', [convId, user.id]);
  for (const o of others) {
    run('INSERT INTO notifications(user_id, type, title, body, link) VALUES(?,?,?,?,?)',
      [o.user_id, 'message', 'رسالة جديدة', `${user.name}: ${body.slice(0, 60)}`, '/messages']);
  }
  return json({ conversation_id: convId }, 201);
}
