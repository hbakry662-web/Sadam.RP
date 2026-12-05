import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** تقرير الحصة من المعلم + إنهاء الحصة */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const cid = Number(id);
  const cls = get<{ teacher_id: number | null; title: string }>('SELECT teacher_id, title FROM classes WHERE id = ?', [cid]);
  if (!cls) return apiError('الحصة غير موجودة', 404);
  const isTeacherOwner = user.role === 'teacher' && user.teacher_id === cls.teacher_id;
  if (!isTeacherOwner && !['super_admin', 'admin', 'branch_manager'].includes(user.role)) return apiError('ليس لديك صلاحية', 403);
  const b = await req.json().catch(() => ({})) as { report?: string; status?: string; notes?: string };
  run("UPDATE classes SET report = ?, notes = COALESCE(?, notes), status = ?, report_recorded_at = datetime('now') WHERE id = ?",
    [String(b.report ?? '').slice(0, 2000) || null, b.notes ? String(b.notes).slice(0, 500) : null, b.status === 'scheduled' ? 'scheduled' : 'completed', cid]);
  audit(user, 'class.report', 'class', cid);
  return json({ ok: true });
}
