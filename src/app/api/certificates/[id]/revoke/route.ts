import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'certificates.revoke')) return apiError('ليس لديك صلاحية لإلغاء الشهادات', 403);
  const cid = Number(id);
  const c = get<{ id: number; student_id: number; status: string; title: string }>('SELECT id, student_id, status, title FROM certificates WHERE id = ?', [cid]);
  if (!c) return apiError('الشهادة غير موجودة', 404);
  if (c.status !== 'issued') return apiError('الشهادة ملغاة مسبقًا', 409);
  const b = await req.json().catch(() => ({})) as { reason?: string };
  const reason = String(b.reason ?? '').slice(0, 300);
  if (!reason.trim()) return apiError('يجب تسجيل سبب الإلغاء', 400);
  run("UPDATE certificates SET status = 'revoked', revoked_at = datetime('now'), revoked_reason = ? WHERE id = ?", [reason, cid]);
  audit(user, 'certificate.revoke', 'certificate', cid, { reason });
  const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [c.student_id]);
  if (st) notify([st.user_id], 'certificate', 'إلغاء شهادة', `تم إلغاء ${c.title} — السبب: ${reason}`, '/student/certificates', 'certificate', cid);
  return json({ ok: true });
}
