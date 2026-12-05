import { query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { CertificatesClient } from './certificates-client';

export const dynamic = 'force-dynamic';

export default async function CertificatesPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, 'certificates.view')) redirect('/staff');
  const students = query<{ id: number; name: string }>('SELECT s.id, u.name FROM students s JOIN users u ON u.id = s.user_id WHERE s.status = ? ORDER BY u.name', ['active']);
  const templates = query<{ id: number; name: string; cert_type: string; title_ar: string }>('SELECT id, name, cert_type, title_ar FROM certificate_templates WHERE active = 1 ORDER BY id');
  const myTeacherId = user.teacher_id ?? -1;
  const myStudents = user.role === 'teacher'
    ? query<{ id: number; name: string }>(
        `SELECT DISTINCT s.id, u.name FROM halaqa_students hs JOIN students s ON s.id = hs.student_id JOIN users u ON u.id = s.user_id
         JOIN halaqat h ON h.id = hs.halaqa_id WHERE h.teacher_id = ? AND hs.status='active' ORDER BY u.name`, [myTeacherId])
    : [];
  return (
    <div>
      <PageHeader title="الشهادات الإلكترونية" subtitle="القوالب، طلبات الإصدار، الاعتماد، والتحقق العام عبر رمز فريد و QR" />
      <div className="card card-pad">
        <CertificatesClient
          students={students}
          myStudents={myStudents}
          templates={templates}
          role={user.role}
          canApprove={can(user.role, 'certificates.approve')}
          canIssue={can(user.role, 'certificates.issue')}
          canRequest={can(user.role, 'certificates.request')}
          canRevoke={can(user.role, 'certificates.revoke')}
        />
      </div>
    </div>
  );
}
