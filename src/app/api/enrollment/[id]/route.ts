import { NextRequest } from 'next/server';
import { get, query, run } from '@/lib/db';
import { currentUser, hashPassword } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** مراجعة طلب التسجيل / تحويله إلى طالب رسمي */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'enrollment.manage')) return apiError('ليس لديك صلاحية', 403);
  const app = get<{ id: number; applicant_name: string; parent_name: string; parent_phone: string; parent_email: string | null; branch_id: number | null; level_id: number | null; gender: string | null; status: string; converted_student_id: number | null }>(
    'SELECT id, applicant_name, parent_name, parent_phone, parent_email, branch_id, level_id, gender, status, converted_student_id FROM enrollment_applications WHERE id = ?', [Number(id)]);
  if (!app) return apiError('الطلب غير موجود', 404);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const action = String(b.action ?? '');
  const statuses = ['new', 'in_review', 'accepted', 'rejected', 'needs_info'];
  if (action === 'status') {
    const status = String(b.status);
    if (!statuses.includes(status)) return apiError('حالة غير صحيحة');
    run('UPDATE enrollment_applications SET status = ?, review_note = COALESCE(?, review_note), reviewed_by = ?, reviewed_at = datetime(\'now\') WHERE id = ?',
      [status, b.note ? String(b.note).slice(0, 500) : null, user.id, app.id]);
    audit(user, 'enrollment.status', 'enrollment_application', app.id, { status });
    return json({ ok: true });
  }
  if (action === 'convert') {
    if (app.status !== 'accepted') return apiError('يجب قبول الطلب قبل تحويله إلى طالب رسمي', 409);
    if (app.converted_student_id) return apiError('تم تحويل هذا الطلب مسبقًا', 409);
    const email = String(b.email ?? '').trim().toLowerCase() || `student${Date.now().toString().slice(-6)}@jeel.demo`;
    if (get('SELECT id FROM users WHERE email = ?', [email])) return apiError('البريد الإلكتروني مستخدم — اختر بريدًا آخر', 409);
    const password = String(b.password || 'Jeel@2026');
    const num = `S-${new Date().getFullYear()}-${String((get<{ c: number }>('SELECT COUNT(*) c FROM students')?.c ?? 0) + 1).padStart(3, '0')}`;
    const studentId = (await import('@/lib/db')).tx(() => {
      const uid = run('INSERT INTO users(email, password_hash, name, role, phone, branch_id, status) VALUES(?,?,?,?,?,?,?)',
        [email, hashPassword(password), app.applicant_name, 'student', app.parent_phone, app.branch_id, 'active']).lastInsertRowid;
      const sid = run('INSERT INTO students(user_id, student_number, branch_id, level_id, gender, join_date, status) VALUES(?,?,?,?,?,?,?)',
        [uid, num, app.branch_id, app.level_id, app.gender, new Date().toISOString().slice(0, 10), 'active']).lastInsertRowid;
      run('UPDATE enrollment_applications SET converted_student_id = ? WHERE id = ?', [sid, app.id]);
      // إنشاء حساب ولي الأمر من بيانات الطلب
      if (app.parent_email) {
        const pEmail = app.parent_email.toLowerCase();
        if (!get('SELECT id FROM users WHERE email = ?', [pEmail])) {
          const puid = run('INSERT INTO users(email, password_hash, name, role, phone, status) VALUES(?,?,?,?,?,?)',
            [pEmail, hashPassword('Jeel@2026'), app.parent_name, 'parent', app.parent_phone, 'active']).lastInsertRowid;
          const pid = run('INSERT INTO parents(user_id, relation) VALUES(?,?)', [puid, 'ولي أمر']).lastInsertRowid;
          run('INSERT INTO student_parents(student_id, parent_id, is_primary) VALUES(?,?,1)', [sid, pid]);
        }
      }
      return sid;
    });
    audit(user, 'enrollment.convert', 'enrollment_application', app.id, { student_id: studentId, email });
    return json({ ok: true, student_id: studentId, email, temp_password: password }, 201);
  }
  return apiError('إجراء غير معروف', 400);
}
