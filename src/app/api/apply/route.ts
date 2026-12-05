import { NextRequest } from 'next/server';
import { run, get } from '@/lib/db';
import { apiError, json } from '@/lib/api';
import { audit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

/** نموذج تقديم طلب تسجيل — عام بدون تسجيل دخول */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const applicantName = String(b.applicant_name ?? '').trim();
  const parentName = String(b.parent_name ?? '').trim();
  const parentPhone = String(b.parent_phone ?? '').trim();
  if (!applicantName || !parentName || !parentPhone) return apiError('بيانات ناقصة — الاسم وولي الأمر ورقم الهاتف مطلوبة');
  if (!/^[\d+\s-]{8,20}$/.test(parentPhone)) return apiError('رقم هاتف غير صالح');
  // حماية بسيطة من التكرار
  const recent = get(`SELECT id FROM enrollment_applications WHERE applicant_name = ? AND parent_phone = ? AND created_at >= datetime('now', '-1 day')`,
    [applicantName, parentPhone]);
  if (recent) return apiError('تم استلام طلب مشابه خلال آخر 24 ساعة');
  const id = run(`INSERT INTO enrollment_applications(applicant_name, gender, birth_date, parent_name, parent_phone, parent_email, level_id, branch_id, preferred_times, notes, status)
    VALUES(?,?,?,?,?,?,?,?,?,?, 'new')`,
    [applicantName.slice(0, 100), b.gender === 'female' ? 'female' : 'male', String(b.birth_date ?? '').slice(0, 10) || null,
     parentName.slice(0, 100), parentPhone.slice(0, 20), String(b.parent_email ?? '').slice(0, 120) || null,
     Number(b.level_id) || null, Number(b.branch_id) || null, String(b.preferred_times ?? '').slice(0, 200), String(b.notes ?? '').slice(0, 500)]).lastInsertRowid;
  audit(null, 'enrollment.public_apply', 'enrollment_application', id, { applicant: applicantName });
  return json({ id, message: 'تم استلام طلب التسجيل — سيتواصل معك قسم القبول قريبًا' }, 201);
}
