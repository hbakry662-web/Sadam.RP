import { NextRequest } from 'next/server';
import { randomBytes } from 'node:crypto';
import { get, query, run, setting } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** اعتماد أو رفض طلب شهادة — الاعتماد يُصدر الشهادة فورًا */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'certificates.approve') && !can(user.role, 'certificates.issue')) return apiError('ليس لديك صلاحية لاعتماد الشهادات', 403);
  const rid = Number(id);
  const reqRow = get<{ id: number; student_id: number; cert_type: string; template_id: number | null; reason: string; status: string }>(
    'SELECT id, student_id, cert_type, template_id, reason, status FROM certificate_requests WHERE id = ?', [rid]);
  if (!reqRow) return apiError('الطلب غير موجود', 404);
  if (reqRow.status !== 'pending') return apiError('تم البت في هذا الطلب مسبقًا', 409);
  const b = await req.json().catch(() => ({})) as { decision?: string; note?: string };
  const decision = b.decision === 'approve' ? 'approve' : 'reject';

  if (decision === 'reject') {
    run("UPDATE certificate_requests SET status = 'rejected', decided_by = ?, decided_at = datetime('now'), decision_note = ? WHERE id = ?",
      [user.id, String(b.note ?? '').slice(0, 500) || null, rid]);
    audit(user, 'certificate.reject', 'certificate_request', rid);
    const requester = get<{ user_id: number }>('SELECT user_id FROM teachers WHERE user_id = (SELECT requested_by FROM certificate_requests WHERE id = ?)', [rid]);
    return json({ ok: true });
  }

  // فحص اعتماد المشرف عند الحاجة
  const needsSupervisor = !!get("SELECT 1 FROM certificate_requirements WHERE cert_type = ? AND condition_type = 'supervisor_approval'", [reqRow.cert_type]);
  if (needsSupervisor && user.role !== 'supervisor' && user.role !== 'super_admin') {
    return apiError('هذا النوع من الشهادات يتطلب اعتماد المشرف الأكاديمي', 403);
  }

  const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [reqRow.student_id]);
  const sName = st ? get<{ name: string }>('SELECT name FROM users WHERE id = ?', [st.user_id])?.name ?? '' : '';
  const tmpl = reqRow.template_id ? get<{ title_ar: string; body_template: string }>('SELECT title_ar, body_template FROM certificate_templates WHERE id = ?', [reqRow.template_id]) : null;
  const title = tmpl?.title_ar ?? 'شهادة إنجاز قرآني';
  const code = `JQ-${randomBytes(4).toString('hex').toUpperCase()}`;
  const number = `JQ-CERT-${Date.now().toString().slice(-8)}`;
  const tx = (await import('@/lib/db')).tx;
  tx(() => {
    run("UPDATE certificate_requests SET status = 'approved', decided_by = ?, decided_at = datetime('now'), decision_note = ? WHERE id = ?",
      [user.id, String(b.note ?? '').slice(0, 500) || null, rid]);
    run(`INSERT INTO certificates(certificate_number, code, student_id, cert_type, template_id, title, achievement_summary, issued_at, issued_by, approved_by, status)
      VALUES(?,?,?,?,?,?,?,?,?,?, 'issued')`,
      [number, code, reqRow.student_id, reqRow.cert_type, reqRow.template_id, title, reqRow.reason || title, new Date().toISOString().slice(0, 10), user.id, user.id]);
  });
  audit(user, 'certificate.issue', 'certificate_request', rid, { number, code, student_id: reqRow.student_id });
  if (st) notify([st.user_id], 'certificate', 'شهادة جديدة', `صدرت لك ${title} — يمكنك تنزيلها من صفحة شهاداتي`, '/student/certificates', 'certificate', rid);
  return json({ ok: true, number, code });
}
