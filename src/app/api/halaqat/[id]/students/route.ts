import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** إسناد طالب إلى حلقة أو إخراجه منها (إدارة/مدير فرع) */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'halaqat.manage') && !can(user.role, 'students.manage')) return apiError('ليس لديك صلاحية', 403);
  const hid = Number(id);
  const h = get<{ capacity: number; status: string; name: string }>('SELECT capacity, status, name FROM halaqat WHERE id = ?', [hid]);
  if (!h) return apiError('الحلقة غير موجودة', 404);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const sid = Number(b.student_id);
  const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [sid]);
  if (!st) return apiError('الطالب غير موجود', 404);

  if (String(b.action) === 'add') {
    if (h.status !== 'active') return apiError('الحلقة غير نشطة', 400);
    const cnt = get<{ c: number }>("SELECT COUNT(*) c FROM halaqa_students WHERE halaqa_id = ? AND status='active'", [hid])?.c ?? 0;
    if (cnt >= h.capacity) return apiError(`الحلقة ممتلئة عن سعتها (${h.capacity} طالب)`, 409);
    run("INSERT INTO halaqa_students(halaqa_id, student_id, status, joined_at) VALUES(?,?, 'active', datetime('now')) ON CONFLICT(halaqa_id, student_id) DO UPDATE SET status = 'active'", [hid, sid]);
    notify([st.user_id], 'halaqa', 'تم إضافتك إلى حلقة', `تم إضافتك إلى حلقة «${h.name}»`, '/student/halaqat', 'halaqa', hid);
    audit(user, 'halaqa.add_student', 'halaqa', hid, { student_id: sid });
  } else if (String(b.action) === 'remove') {
    run("UPDATE halaqa_students SET status = 'left' WHERE halaqa_id = ? AND student_id = ?", [hid, sid]);
    audit(user, 'halaqa.remove_student', 'halaqa', hid, { student_id: sid });
  } else return apiError('إجراء غير معروف', 400);
  return json({ ok: true });
}
