import { NextRequest } from 'next/server';
import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** أرشيف التسجيلات — النطاق يحدد بالصلاحيات */
export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'recitations.view') && user.role !== 'student' && user.role !== 'parent') return apiError('ليس لديك صلاحية', 403);
  const url = new URL(req.url);
  const params: unknown[] = [];
  let where = '1=1';
  const status = url.searchParams.get('status');
  if (status && status !== 'all') { where += ' AND ar.status = ?'; params.push(status); }
  const student = url.searchParams.get('student');
  if (student) { where += ' AND ar.student_id = ?'; params.push(Number(student)); }
  if (user.role === 'student' && user.student_id) { where += ' AND ar.student_id = ?'; params.push(user.student_id); }
  if (user.role === 'parent' && user.parent_id) { where += ' AND ar.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)'; params.push(user.parent_id); }
  if (user.role === 'teacher' && user.teacher_id) { where += ' AND (ar.teacher_id = ? OR ar.student_id IN (SELECT hs.student_id FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE h.teacher_id = ?))'; params.push(user.teacher_id, user.teacher_id); }
  if (user.role === 'branch_manager' && user.branch_id) { where += ' AND s.branch_id = ?'; params.push(user.branch_id); }
  const rows = query(
    `SELECT ar.*, u.name as student_name, u2.name as teacher_name, h.name as halaqa_name, u3.name as reviewed_by_name, f.size_bytes
     FROM audio_records ar
     JOIN students s ON s.id = ar.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN teachers t ON t.id = ar.teacher_id LEFT JOIN users u2 ON u2.id = t.user_id
     LEFT JOIN halaqat h ON h.id = ar.halaqa_id
     LEFT JOIN users u3 ON u3.id = ar.reviewed_by
     LEFT JOIN files f ON f.id = ar.file_id
     WHERE ${where} ORDER BY ar.created_at DESC LIMIT 300`, params);
  return json({ rows });
}
