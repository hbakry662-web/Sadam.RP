import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** حفظ حضور الحصة (دفعة) — يسمح فقط لمعلم الحصة أو من يملك صلاحية الحضور */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const cid = Number(id);
  const cls = get<{ teacher_id: number | null; status: string; session_date: string; title: string }>('SELECT teacher_id, status, session_date, title FROM classes WHERE id = ?', [cid]);
  if (!cls) return apiError('الحصة غير موجودة', 404);
  const isTeacherOwner = user.role === 'teacher' && user.teacher_id === cls.teacher_id;
  if (!can(user.role, 'attendance.record') && !isTeacherOwner) return apiError('ليس لديك صلاحية لتسجيل الحضور', 403);
  const body = await req.json().catch(() => ({})) as { records?: Array<{ student_id: number; status: string; note?: string }> };
  const records = body.records ?? [];
  if (!records.length) return apiError('لا توجد سجلات حضور');
  const allowed = ['present', 'absent', 'late', 'excused'];
  let saved = 0;
  for (const rec of records) {
    if (!allowed.includes(rec.status)) continue;
    const sid = Number(rec.student_id);
    if (!get('SELECT 1 FROM halaqa_students WHERE halaqa_id = (SELECT halaqa_id FROM classes WHERE id = ?) AND student_id = ?', [cid, sid])) continue;
    run(`INSERT INTO class_attendance(class_id, student_id, status, recorded_by, recorded_at, note) VALUES(?,?,?,?,datetime('now'),?)
         ON CONFLICT(class_id, student_id) DO UPDATE SET status = excluded.status, recorded_by = excluded.recorded_by, recorded_at = excluded.recorded_at, note = excluded.note`,
      [cid, sid, rec.status, user.id, rec.note ? String(rec.note).slice(0, 200) : null]);
    saved++;
    if (rec.status === 'absent') {
      const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [sid]);
      if (st) notify([st.user_id], 'attendance', 'تم تسجيل غياب', `تم تسجيل غيابك في حصة «${cls.title}» بتاريخ ${cls.session_date}`, '/student/attendance', 'class', cid);
    }
  }
  audit(user, 'attendance.record', 'class', cid, { saved, date: cls.session_date });
  return json({ ok: true, saved });
}
