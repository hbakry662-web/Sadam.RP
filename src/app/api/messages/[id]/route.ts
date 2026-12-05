import { NextRequest } from 'next/server';
import { query, get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** قراءة رسائل محادثة (للمشاركين فقط) وتحديث حالة القراءة */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const convId = Number(id);
  const member = get('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?', [convId, user.id]);
  if (!member) return apiError('المحادثة لا تخصك', 403);
  const rows = query<{ id: number; sender_id: number; body: string; created_at: string; sender_name: string }>(
    `SELECT m.id, m.sender_id, m.body, m.created_at, u.name as sender_name
     FROM messages m JOIN users u ON u.id = m.sender_id
     WHERE m.conversation_id = ? ORDER BY m.created_at ASC LIMIT 200`, [convId]);
  run('UPDATE conversation_participants SET last_read_at = datetime(\'now\') WHERE conversation_id = ? AND user_id = ?', [convId, user.id]);
  const participants = query<{ user_id: number; name: string; role: string }>(
    `SELECT cp.user_id, u.name, u.role FROM conversation_participants cp JOIN users u ON u.id = cp.user_id WHERE cp.conversation_id = ?`, [convId]);
  return json({ rows, participants });
}
