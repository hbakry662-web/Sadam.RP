import { NextRequest } from 'next/server';
import { query, get, run } from '@/lib/db';
import { currentUser, hashPassword } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { apiError, json, parsePage } from '@/lib/api';
import { today } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'students.view')) return apiError('ليس لديك صلاحية', 403);
  const url = new URL(req.url);
  const { page, per, offset } = parsePage(url);
  const q = url.searchParams.get('q')?.trim() ?? '';
  const params: unknown[] = [];
  const wh: string[] = [];

  if (user.role === 'branch_manager' && user.branch_id) { wh.push('s.branch_id = ?'); params.push(user.branch_id); }
  if (user.role === 'teacher' && user.teacher_id) {
    wh.push('s.id IN (SELECT hs.student_id FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE h.teacher_id = ? AND hs.status = ?)');
    params.push(user.teacher_id, 'active');
  }
  if (user.role === 'parent' && user.parent_id) {
    wh.push('s.id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)');
    params.push(user.parent_id);
  }
  if (q) { wh.push('(u.name LIKE ? OR s.student_number LIKE ? OR u.email LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (url.searchParams.get('branch') && url.searchParams.get('branch') !== 'all') { wh.push('s.branch_id = ?'); params.push(Number(url.searchParams.get('branch'))); }
  if (url.searchParams.get('level') && url.searchParams.get('level') !== 'all') { wh.push('s.level_id = ?'); params.push(Number(url.searchParams.get('level'))); }
  if (url.searchParams.get('status') && url.searchParams.get('status') !== 'all') { wh.push('s.status = ?'); params.push(url.searchParams.get('status')); }
  const halaqa = url.searchParams.get('halaqa');
  if (halaqa && halaqa !== 'all') { wh.push('s.id IN (SELECT student_id FROM halaqa_students WHERE halaqa_id = ? AND status = ?)'); params.push(Number(halaqa), 'active'); }
  const teacher = url.searchParams.get('teacher');
  if (teacher && teacher !== 'all') { wh.push('s.id IN (SELECT hs.student_id FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE h.teacher_id = ? AND hs.status = ?)'); params.push(Number(teacher), 'active'); }
  const sub = url.searchParams.get('sub');
  if (sub && sub !== 'all') { wh.push(`s.id IN (SELECT student_id FROM subscriptions WHERE status = ?)`); params.push(sub === 'none' ? 'x_none' : sub); }

  const where = wh.length ? 'WHERE ' + wh.join(' AND ') : '';
  const rows = query(
    `SELECT s.id, s.student_number, s.status, s.join_date, s.gender, s.memorization_level,
      u.name, u.email, u.phone, u.status as user_status,
      b.name as branch_name, l.name as level_name,
      sub.status as sub_status, sub.end_date as sub_end,
      (SELECT u2.name FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id JOIN teachers t ON t.id = h.teacher_id JOIN users u2 ON u2.id = t.user_id WHERE hs.student_id = s.id AND hs.status='active' LIMIT 1) as teacher_name,
      (SELECT h.name FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE hs.student_id = s.id AND hs.status='active' LIMIT 1) as halaqa_name
     FROM students s JOIN users u ON u.id = s.user_id
     LEFT JOIN branches b ON b.id = s.branch_id
     LEFT JOIN levels l ON l.id = s.level_id
     LEFT JOIN subscriptions sub ON sub.student_id = s.id AND sub.status='active'
     ${where} GROUP BY s.id ORDER BY s.id DESC LIMIT ? OFFSET ?`, [...params, per, offset]);
  const total = get<{ c: number }>(`SELECT COUNT(DISTINCT s.id) c FROM students s JOIN users u ON u.id = s.user_id ${where}`, params)?.c ?? 0;
  return json({ rows, total, page, per });
}

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'students.manage')) return apiError('ليس لديك صلاحية لإضافة طالب', 403);
  const body = await req.json().catch(() => ({})) as Record<string, unknown>;
  const name = String(body.name ?? '').trim();
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!name) return apiError('اسم الطالب مطلوب');
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return apiError('بريد إلكتروني غير صالح');
  if (get('SELECT id FROM users WHERE email = ?', [email])) return apiError('البريد الإلكتروني مستخدم بالفعل');
  const password = String(body.password || 'Jeel@2026');
  const num = `S-${new Date().getFullYear()}-${String((get<{ c: number }>('SELECT COUNT(*) c FROM students')?.c ?? 0) + 1).padStart(3, '0')}`;
  try {
    const uid = run('INSERT INTO users(email, password_hash, name, role, phone, branch_id, status) VALUES(?,?,?,?,?,?,?)',
      [email, hashPassword(password), name, 'student', body.phone ? String(body.phone) : null, Number(body.branch_id) || null, 'active']).lastInsertRowid;
    const sid = run('INSERT INTO students(user_id, student_number, branch_id, level_id, gender, birth_date, address, join_date, memorization_level, status, notes) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      [uid, num, Number(body.branch_id) || null, Number(body.level_id) || null, body.gender ? String(body.gender) : null,
       body.birth_date ? String(body.birth_date) : null, body.address ? String(body.address) : null, today(), 'beginner', 'active', body.notes ? String(body.notes) : null]).lastInsertRowid;
    // ربط ولي أمر (اختياري — ينشأ إن لم يكن موجودًا)
    const parentEmail = String(body.parent_email ?? '').trim().toLowerCase();
    if (parentEmail) {
      let pu = get<{ id: number }>('SELECT id FROM users WHERE email = ?', [parentEmail]);
      if (!pu) {
        const puid = run('INSERT INTO users(email, password_hash, name, role, phone, status) VALUES(?,?,?,?,?,?)',
          [parentEmail, hashPassword(String(body.parent_password || 'Jeel@2026')), String(body.parent_name || `ولي أمر ${name}`), 'parent', body.parent_phone ? String(body.parent_phone) : null, 'active']).lastInsertRowid;
        pu = { id: puid };
      }
      const pid = get<{ id: number }>('SELECT id FROM parents WHERE user_id = ?', [pu.id])?.id ??
        run('INSERT INTO parents(user_id, relation) VALUES(?,?)', [pu.id, 'ولي أمر']).lastInsertRowid;
      run('INSERT OR IGNORE INTO student_parents(student_id, parent_id, is_primary) VALUES(?,?,1)', [sid, pid]);
    }
    audit(user, 'student.create', 'student', sid, { name, email, student_number: num });
    return json({ id: sid, student_number: num, user_id: uid, temp_password: password }, 201);
  } catch (e) {
    return apiError(e instanceof Error ? e.message : 'فشل إنشاء الطالب', 400);
  }
}
