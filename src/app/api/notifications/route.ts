import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const b = await req.json().catch(() => ({})) as { id?: number; all?: boolean };
  if (b.all) {
    run('UPDATE notifications SET read = 1 WHERE user_id = ?', [user.id]);
    return json({ ok: true });
  }
  const nid = Number(b.id);
  if (!get('SELECT id FROM notifications WHERE id = ? AND user_id = ?', [nid, user.id])) return apiError('الإشعار غير موجود', 404);
  run('UPDATE notifications SET read = 1 WHERE id = ?', [nid]);
  return json({ ok: true });
}
