import { NextRequest } from 'next/server';
import { get, run } from '@/lib/db';
import { json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** التحقق العام من الشهادة — يعرض الحد الأدنى من البيانات فقط */
export async function GET(req: NextRequest) {
  const code = new URL(req.url).searchParams.get('code')?.trim().toUpperCase() ?? '';
  if (!code) return json({ found: false });
  const c = get<{ id: number; status: string; title: string; issued_at: string; certificate_number: string; revoked_reason: string | null; student_id: number }>(
    'SELECT id, status, title, issued_at, certificate_number, revoked_reason, student_id FROM certificates WHERE UPPER(code) = ? OR UPPER(certificate_number) = ?', [code, code]);
  if (!c) return json({ found: false });
  run('INSERT INTO certificate_verifications(code) VALUES(?)', [code]);
  run('UPDATE certificates SET verification_count = verification_count + 1 WHERE id = ?', [c.id]);
  const s = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [c.student_id]);
  const name = s ? get<{ name: string }>('SELECT name FROM users WHERE id = ?', [s.user_id])?.name : null;
  return json({
    found: true, status: c.status, title: c.title, student_name: name ?? '—',
    issued_at: c.issued_at, certificate_number: c.certificate_number, revoked_reason: c.revoked_reason,
  });
}
