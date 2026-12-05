import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { apiError, json } from '@/lib/api';
import { runAlertScan } from '@/lib/alerts';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'alerts.handle') && !can(user.role, 'alerts.view')) return apiError('ليس لديك صلاحية', 403);
  const b = await req.json().catch(() => ({})) as { action?: string; id?: number; status?: string; note?: string };
  if (b.action === 'scan') {
    const { fired } = runAlertScan();
    return json({ ok: true, fired });
  }
  const aid = Number(b.id);
  const status = String(b.status ?? '');
  if (!aid || !['in_progress', 'resolved', 'dismissed', 'new'].includes(status)) return apiError('بيانات غير صحيحة');
  const alert = get<{ id: number; status: string }>('SELECT id, status FROM system_alerts WHERE id = ?', [aid]);
  if (!alert) return apiError('التنبيه غير موجود', 404);
  if (alert.status === 'resolved' || alert.status === 'dismissed') return apiError('تم معالجة هذا التنبيه مسبقًا', 409);
  if (status === 'dismissed' && !String(b.note ?? '').trim()) return apiError('الرفض يتطلب تسجيل السبب', 400);
  run('UPDATE system_alerts SET status = ?, resolve_note = ?, assignee_user_id = COALESCE(assignee_user_id, ?), updated_at = datetime(\'now\') WHERE id = ?',
    [status, String(b.note ?? '').slice(0, 300) || null, user.id, aid]);
  run('INSERT INTO alert_history(alert_id, action, note, by_user_id) VALUES(?,?,?,?)', [aid, status, String(b.note ?? '').slice(0, 300) || null, user.id]);
  audit(user, 'alert.update', 'system_alert', aid, { status });
  return json({ ok: true });
}
