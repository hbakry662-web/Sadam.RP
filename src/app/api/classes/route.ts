import { NextRequest } from 'next/server';
import { query, get, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';
import { findConflicts } from '@/lib/classes';

export const dynamic = 'force-dynamic';

/** قائمة الحصص مع الفلترة */
export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const url = new URL(req.url);
  const params: unknown[] = [];
  const wh: string[] = ['1=1'];
  if (user.role === 'teacher' && user.teacher_id) { wh.push('cl.teacher_id = ?'); params.push(user.teacher_id); }
  if (user.role === 'branch_manager' && user.branch_id) { wh.push('cl.branch_id = ?'); params.push(user.branch_id); }
  const date = url.searchParams.get('date');
  if (date) { wh.push('cl.session_date = ?'); params.push(date); }
  const from = url.searchParams.get('from');
  if (from) { wh.push('cl.session_date >= ?'); params.push(from); }
  const to = url.searchParams.get('to');
  if (to) { wh.push('cl.session_date <= ?'); params.push(to); }
  const status = url.searchParams.get('status');
  if (status && status !== 'all') { wh.push('cl.status = ?'); params.push(status); }
  const halaqa = url.searchParams.get('halaqa');
  if (halaqa && halaqa !== 'all') { wh.push('cl.halaqa_id = ?'); params.push(Number(halaqa)); }
  const rows = query(
    `SELECT cl.*, h.name as halaqa_name, u.name as teacher_name, b.name as branch_name,
      (SELECT COUNT(*) FROM class_attendance ca WHERE ca.class_id = cl.id AND ca.status IN ('present','late')) attendance_count,
      (SELECT COUNT(*) FROM halaqa_students hs WHERE hs.halaqa_id = cl.halaqa_id AND hs.status='active') total_students
     FROM classes cl LEFT JOIN halaqat h ON h.id = cl.halaqa_id
     LEFT JOIN teachers t ON t.id = cl.teacher_id LEFT JOIN users u ON u.id = t.user_id
     LEFT JOIN branches b ON b.id = cl.branch_id
     WHERE ${wh.join(' AND ')} ORDER BY cl.session_date DESC, cl.start_time DESC LIMIT 300`, params);
  return json({ rows });
}


function halaqaAudience(halaqaId: number | null): number[] {
  if (!halaqaId) return [];
  const rows = query<{ user_id: number }>(
    `SELECT s.user_id FROM halaqa_students hs JOIN students s ON s.id = hs.student_id WHERE hs.halaqa_id = ? AND hs.status = 'active'`, [halaqaId]);
  return rows.map((r) => r.user_id);
}
function teacherUser(teacherId: number | null): number | null {
  if (!teacherId) return null;
  return get<{ user_id: number }>('SELECT user_id FROM teachers WHERE id = ?', [teacherId])?.user_id ?? null;
}

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'classes.manage')) return apiError('ليس لديك صلاحية لجدولة حصص', 403);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const halaqaId = Number(b.halaqa_id) || null;
  const halaqa = halaqaId ? get<{ teacher_id: number | null; branch_id: number | null; start_time: string; end_time: string; name: string }>('SELECT teacher_id, branch_id, start_time, end_time, name FROM halaqat WHERE id = ?', [halaqaId]) : null;
  const teacherId = Number(b.teacher_id) || halaqa?.teacher_id || null;
  const date = String(b.session_date ?? '').slice(0, 10);
  const start = String(b.start_time ?? halaqa?.start_time ?? '16:00').slice(0, 5);
  const end = String(b.end_time ?? halaqa?.end_time ?? '17:30').slice(0, 5);
  if (!date) return apiError('تاريخ الحصة مطلوب');

  const conflicts = findConflicts(halaqaId, teacherId, date, start, end);
  if (conflicts.length) return apiError(`تعذر الجدولة: ${conflicts.join('؛ ')}`, 409);

  const id = run(`INSERT INTO classes(halaqa_id, teacher_id, branch_id, title, class_type, session_date, start_time, end_time, meeting_url, status, notes, created_by)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`.replace('?,?,?,?,?,?,?,?,?,?,?,?,?', '?,?,?,?,?,?,?,?,?,?,?,?,?'), [
    halaqaId, teacherId, Number(b.branch_id) || halaqa?.branch_id || null, String(b.title ?? '').slice(0, 200) || 'حصة',
    String(b.class_type ?? 'memorization').slice(0, 30), date, start, end,
    String(b.meeting_url ?? '').slice(0, 500) || null, 'scheduled', String(b.notes ?? '').slice(0, 500) || null, user.id]).lastInsertRowid;
  const audience = [...halaqaAudience(halaqaId), teacherUser(teacherId)].filter(Boolean) as number[];
  notify(audience.filter((u) => u !== user.id), 'schedule', 'حصة جديدة مجدولة', `تمت جدولة حصة بتاريخ ${date} الساعة ${start}`, '/schedule', 'class', id);
  audit(user, 'class.create', 'class', id, { date, start, end });
  return json({ id }, 201);
}
