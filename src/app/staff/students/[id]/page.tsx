import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { get, query, setting } from '@/lib/db';
import { surahName } from '@/lib/quran';
import { PageHeader, Section, Card, Badge, KV, Avatar, Progress, Timeline, EmptyState } from '@/components/ui';
import { StudentProfileTabs } from './profile-tabs';
import { fmtDate, fmtDateShort, fmtMoney, gradeBadge, ATTENDANCE_STATUS, SUBMISSION_STATUS, EXAM_TYPES } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function StudentProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) redirect('/login');
  const sid = Number(id);
  const s = get<Record<string, unknown>>(
    `SELECT s.*, u.name, u.email, u.phone, u.status as user_status, b.name as branch_name, l.name as level_name
     FROM students s JOIN users u ON u.id = s.user_id
     LEFT JOIN branches b ON b.id = s.branch_id LEFT JOIN levels l ON l.id = s.level_id WHERE s.id = ?`, [sid]);
  if (!s) redirect('/staff/students');
  const cur = setting('currency', 'EGP');

  const parents = query('SELECT u.name, u.email, u.phone, p.relation, sp.is_primary FROM student_parents sp JOIN parents p ON p.id = sp.parent_id JOIN users u ON u.id = p.user_id WHERE sp.student_id = ?', [sid]);
  const halaqat = query('SELECT h.id, h.name, h.type, hs.joined_at, hs.status, u.name as teacher_name FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id LEFT JOIN teachers t ON t.id = h.teacher_id LEFT JOIN users u ON u.id = t.user_id WHERE hs.student_id = ?', [sid]);
  const attendance = query(`SELECT ca.status, cl.session_date, cl.title FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id WHERE ca.student_id = ? ORDER BY cl.session_date DESC LIMIT 20`, [sid]);
  const attStats = get<{ present: number; absent: number; total: number }>(
    `SELECT SUM(CASE WHEN ca.status IN ('present','late') THEN 1 ELSE 0 END) present, SUM(CASE WHEN ca.status='absent' THEN 1 ELSE 0 END) absent, COUNT(*) total
     FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id WHERE ca.student_id = ?`, [sid]) ?? { present: 0, absent: 0, total: 0 };
  const plans = query(`SELECT * FROM memorization_plans WHERE student_id = ? ORDER BY id DESC`, [sid]);
  const revisions = query(`SELECT rr.*, u.name as teacher_name FROM revision_records rr LEFT JOIN teachers t ON t.id = rr.teacher_id LEFT JOIN users u ON u.id = t.user_id WHERE rr.student_id = ? ORDER BY rr.last_date DESC LIMIT 10`, [sid]);
  const audio = query(`SELECT ar.*, u.name as reviewer_name FROM audio_records ar LEFT JOIN users u ON u.id = ar.reviewed_by WHERE ar.student_id = ? ORDER BY ar.id DESC LIMIT 15`, [sid]);
  const exams = query(`SELECT er.*, e.title, e.type, e.max_score, e.exam_date FROM exam_results er JOIN exams e ON e.id = er.exam_id WHERE er.student_id = ? ORDER BY e.exam_date DESC`, [sid]);
  const assessments = query(`SELECT * FROM periodic_assessments WHERE student_id = ? AND status != 'draft' ORDER BY period_end DESC`, [sid]);
  const assignments = query(`SELECT at2.assignment_id, a.title, a.due_date, asub.status as sub_status, asub.score, asub.feedback FROM assignment_targets at2
    JOIN assignments a ON a.id = at2.assignment_id
    LEFT JOIN assignment_submissions asub ON asub.assignment_id = a.id AND asub.student_id = ?
    WHERE at2.student_id = ? ORDER BY a.id DESC LIMIT 15`, [sid, sid]);
  const invoices = query(`SELECT * FROM invoices WHERE student_id = ? ORDER BY issue_date DESC LIMIT 10`, [sid]);
  const payments = query(`SELECT * FROM payments WHERE student_id = ? ORDER BY paid_at DESC LIMIT 10`, [sid]);
  const subscriptions = query(`SELECT sub.*, p.name as plan_name FROM subscriptions sub LEFT JOIN subscription_plans p ON p.id = sub.plan_id WHERE sub.student_id = ? ORDER BY sub.id DESC`, [sid]);
  const certificates = query(`SELECT * FROM certificates WHERE student_id = ? AND status='issued' ORDER BY issued_at DESC`, [sid]);
  const materials = query(`SELECT m.* FROM learning_materials m WHERE m.visibility='all' OR m.halaqa_id IN (SELECT halaqa_id FROM halaqa_students WHERE student_id = ?) ORDER BY m.id DESC LIMIT 10`, [sid]);
  const feedback = query(`SELECT tf.*, u.name as teacher_name FROM teacher_feedback tf LEFT JOIN teachers t ON t.id = tf.teacher_id LEFT JOIN users u ON u.id = t.user_id WHERE tf.student_id = ? ORDER BY tf.id DESC LIMIT 10`, [sid]);
  const schedule = query(`SELECT cl.* FROM classes cl WHERE cl.halaqa_id IN (SELECT halaqa_id FROM halaqa_students WHERE student_id = ? AND status='active') AND cl.session_date >= date('now') AND cl.status='scheduled' ORDER BY cl.session_date LIMIT 10`, [sid]);

  const name = String(s.name);
  return (
    <div>
      <PageHeader title={name} subtitle={`ملف الطالب — ${String(s.student_number)} • ${String(s.branch_name ?? 'بلا فرع')}`}
        actions={
          <>
            <Link href="/staff/students" className="btn-outline btn-sm">← قائمة الطلاب</Link>
            {can(user.role, 'certificates.request') && <Link href={`/staff/certificates?student=${sid}`} className="btn-gold btn-sm">ترشيح لشهادة</Link>}
          </>
        }
      />
      <div className="grid lg:grid-cols-4 gap-4 mb-6">
        <Card className="lg:col-span-1">
          <div className="flex flex-col items-center text-center">
            <Avatar name={name} size={16} />
            <div className="mt-3 font-extrabold text-lg">{name}</div>
            <div className="text-xs text-ink-400 mb-3" dir="ltr">{String(s.email)}</div>
            <Badge tone={s.status === 'active' ? 'green' : 'red'}>{s.status === 'active' ? 'حساب نشط' : 'موقوف'}</Badge>
            <div className="w-full mt-4 text-start">
              <KV k="رقم الطالب" v={<span dir="ltr" className="font-mono">{String(s.student_number)}</span>} />
              <KV k="الفرع" v={String(s.branch_name ?? '—')} />
              <KV k="المستوى" v={String(s.level_name ?? '—')} />
              <KV k="تاريخ التسجيل" v={fmtDate(String(s.join_date ?? ''))} />
              <KV k="الهاتف" v={<span dir="ltr">{String(s.phone ?? '—')}</span>} />
              <KV k="مستوى الحفظ" v={{ beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' }[String(s.memorization_level)] ?? '—'} />
            </div>
          </div>
        </Card>
        <div className="lg:col-span-3">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <StatMini label="نسبة الحضور" value={attStats.total ? `${Math.round((attStats.present / attStats.total) * 100)}%` : '—'} progress={attStats.total ? (attStats.present / attStats.total) * 100 : 0} />
            <StatMini label="متوسط التقييمات" value={assessments.length ? `${Math.round(assessments.reduce((a, x) => a + Number(x.overall_score), 0) / assessments.length)}%` : '—'} progress={assessments.length ? assessments.reduce((a, x) => a + Number(x.overall_score), 0) / assessments.length : 0} />
            <StatMini label="تسجيلات التسميع" value={String(audio.length)} progress={Math.min(100, audio.length * 10)} tone="gold" />
            <StatMini label="الشهادات" value={String(certificates.length)} progress={Math.min(100, certificates.length * 25)} tone="gold" />
          </div>
          <StudentProfileTabs
            sid={sid}
            data={{
              parents, halaqat, attendance, attStats, plans, revisions, audio, exams, assessments,
              assignments, invoices, payments, subscriptions, certificates, materials, feedback, schedule,
            }}
          />
        </div>
      </div>
    </div>
  );
}

function StatMini({ label, value, progress, tone = 'green' }: { label: string; value: string; progress: number; tone?: 'green' | 'gold' }) {
  return (
    <div className="stat-card">
      <span className="text-xs font-semibold text-ink-500 dark:text-ink-300">{label}</span>
      <span className="text-xl font-extrabold">{value}</span>
      <Progress value={progress} tone={tone} />
    </div>
  );
}
