import { NextRequest } from 'next/server';
import { randomBytes } from 'node:crypto';
import { get, query, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** ترشيح طالب لشهادة (المعلم) أو طلب إصدار مباشر (الإدارة) */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const sid = Number(b.student_id);
  const certType = String(b.cert_type ?? '');
  if (!sid || !certType) return apiError('بيانات ناقصة');
  const canRequest = can(user.role, 'certificates.request') || can(user.role, 'certificates.issue');
  if (!canRequest) return apiError('ليس لديك صلاحية لترشيح طالب', 403);
  if (user.role === 'teacher') {
    const owned = get(`SELECT 1 FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE hs.student_id = ? AND h.teacher_id = ?`, [sid, user.teacher_id]);
    if (!owned) return apiError('الطالب ليس ضمن طلابك', 403);
  }
  // فحص شروط الاستحقاق: الحد الأدنى للتقييم الدوري
  const reqs = query<{ condition_type: string; threshold_json: string }>('SELECT condition_type, threshold_json FROM certificate_requirements WHERE cert_type = ?', [certType]);
  for (const r of reqs) {
    if (r.condition_type === 'min_assessment') {
      const th = Number(JSON.parse(r.threshold_json || '{}').min_assessment ?? 60);
      const last = get<{ overall_score: number }>("SELECT overall_score FROM periodic_assessments WHERE student_id = ? AND status != 'draft' ORDER BY period_end DESC LIMIT 1", [sid]);
      if (!last || last.overall_score < th) {
        return apiError(`شرط الشهادة: التقييم الدوري الأخير ${last ? `(${Math.round(last.overall_score)}%)` : 'غير متوفر'} دون الحد المطلوب ${th}%`, 409);
      }
    }
  }
  const id = run('INSERT INTO certificate_requests(student_id, cert_type, template_id, requested_by, reason, status) VALUES(?,?,?,?,?,?)',
    [sid, certType, Number(b.template_id) || null, user.id, String(b.reason ?? '').slice(0, 500), 'pending']).lastInsertRowid;
  audit(user, 'certificate.request', 'certificate_request', id, { student_id: sid, cert_type: certType });
  // إشعار المعتمدين
  const approvers = query<{ id: number }>("SELECT id FROM users WHERE role IN ('super_admin','admin','supervisor') AND status='active'").map((r) => r.id);
  notify(approvers, 'certificate', 'طلب شهادة جديد بانتظار الاعتماد', `طلب ${user.name} إصدار شهادة لطالب — راجع طلبات الشهادات`, '/staff/certificates', 'certificate_request', id);
  return json({ id }, 201);
}
