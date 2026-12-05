import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** اعتماد التقييم الدوري من المشرف الأكاديمي */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'assessments.review')) return apiError('ليس لديك صلاحية لاعتماد التقييمات', 403);
  const pid = Number(id);
  const pa = get<{ id: number }>('SELECT id FROM periodic_assessments WHERE id = ?', [pid]);
  if (!pa) return apiError('التقييم غير موجود', 404);
  const b = await req.json().catch(() => ({})) as { status?: string; note?: string };
  const status = ['reviewed', 'submitted'].includes(String(b.status)) ? String(b.status) : 'reviewed';
  run('UPDATE periodic_assessments SET status = ?, reviewed_by = ?, reviewed_at = datetime(\'now\') WHERE id = ?', [status, user.id, pid]);
  audit(user, 'assessment.review', 'periodic_assessment', pid, { status });
  return json({ ok: true });
}
