import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';
import { findConflicts } from '@/lib/classes';

export const dynamic = 'force-dynamic';

function audience(classRow: { halaqa_id: number | null; teacher_id: number | null }): number[] {
  const out: number[] = [];
  if (classRow.halaqa_id) {
    for (const r of get2(`SELECT s.user_id FROM halaqa_students hs JOIN students s ON s.id = hs.student_id WHERE hs.halaqa_id = ${classRow.halaqa_id} AND hs.status = 'active'`)) out.push(r.user_id);
  }
  if (classRow.teacher_id) {
    const t = get<{ user_id: number }>('SELECT user_id FROM teachers WHERE id = ?', [classRow.teacher_id]);
    if (t) out.push(t.user_id);
  }
  return out;
}
function get2(sql: string): Array<{ user_id: number }> {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { query } = require('@/lib/db') as typeof import('@/lib/db');
  return query(sql);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const cid = Number(id);
  const cls = get<{ halaqa_id: number | null; teacher_id: number | null; session_date: string; status: string; title: string }>('SELECT halaqa_id, teacher_id, session_date, status, title FROM classes WHERE id = ?', [cid]);
  if (!cls) return apiError('الحصة غير موجودة', 404);
  const isTeacherOwner = user.role === 'teacher' && user.teacher_id === cls.teacher_id;
  if (!can(user.role, 'classes.manage') && !isTeacherOwner) return apiError('ليس لديك صلاحية', 403);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;

  // تحديث رابط الاجتماع ورفع الملفات والملاحظات من المعلم
  const sets: string[] = []; const vals: unknown[] = [];
  for (const key of ['title', 'meeting_url', 'notes', 'class_type'] as const) {
    if (b[key] !== undefined && (can(user.role, 'classes.manage') || isTeacherOwner)) { sets.push(`${key} = ?`); vals.push(String(b[key]).slice(0, 500)); }
  }
  if (sets.length) run(`UPDATE classes SET ${sets.join(', ')} WHERE id = ?`, [...vals, cid]);

  if (b.session_date !== undefined || b.start_time !== undefined || b.end_time !== undefined) {
    if (!can(user.role, 'classes.manage') && !isTeacherOwner) return apiError('ليس لديك صلاحية لتغيير الموعد', 403);
    const date = String(b.session_date ?? cls.session_date).slice(0, 10);
    const cur = get<{ start_time: string; end_time: string; halaqa_id: number | null; teacher_id: number | null }>('SELECT start_time, end_time, halaqa_id, teacher_id FROM classes WHERE id = ?', [cid]);
    const start = String(b.start_time ?? cur?.start_time ?? '16:00').slice(0, 5);
    const end = String(b.end_time ?? cur?.end_time ?? '17:30').slice(0, 5);
    const conflicts = findConflicts(cur?.halaqa_id ?? null, cur?.teacher_id ?? null, date, start, end, cid);
    if (conflicts.length) return apiError(`تعذر التعديل: ${conflicts.join('؛ ')}`, 409);
    run('UPDATE classes SET session_date = ?, start_time = ?, end_time = ? WHERE id = ?', [date, start, end, cid]);
    if (date !== cls.session_date) {
      notify(audience(cls), 'schedule', 'تغيير موعد حصة', `تم تغيير موعد حصة «${cls.title}» إلى ${date} الساعة ${start}`, '/schedule', 'class', cid);
      audit(user, 'class.reschedule', 'class', cid, { from: cls.session_date, to: date });
    }
  }

  if (b.status !== undefined) {
    const status = String(b.status).slice(0, 20);
    if (['scheduled', 'completed', 'cancelled'].includes(status)) {
      run('UPDATE classes SET status = ? WHERE id = ?', [status, cid]);
      if (status === 'cancelled') {
        notify(audience(cls), 'schedule', 'إلغاء حصة', `تم إلغاء حصة «${cls.title}» بتاريخ ${cls.session_date}`, '/schedule', 'class', cid);
        audit(user, 'class.cancel', 'class', cid);
      }
      if (status === 'completed') run('UPDATE classes SET report_recorded_at = COALESCE(report_recorded_at, datetime(\'now\')) WHERE id = ?', [cid]);
    }
  }
  return json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'classes.manage')) return apiError('ليس لديك صلاحية', 403);
  const cid = Number(id);
  const cls = get<{ title: string; session_date: string; halaqa_id: number | null; teacher_id: number | null }>('SELECT title, session_date, halaqa_id, teacher_id FROM classes WHERE id = ?', [cid]);
  if (!cls) return apiError('الحصة غير موجودة', 404);
  const hasAttendance = get<{ c: number }>('SELECT COUNT(*) c FROM class_attendance WHERE class_id = ?', [cid])?.c ?? 0;
  if (hasAttendance) return apiError('لا يمكن حذف حصة مسجل بها حضور — ألغِ الحصة بدلًا من حذفها', 400);
  run('DELETE FROM classes WHERE id = ?', [cid]);
  notify(audience(cls), 'schedule', 'إلغاء حصة', `تم إلغاء حصة «${cls.title}» بتاريخ ${cls.session_date}`, '/schedule', 'class', cid);
  audit(user, 'class.delete', 'class', cid);
  return json({ ok: true });
}
