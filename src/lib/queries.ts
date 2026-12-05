import { query, get, setting } from './db';
import { today } from './utils';

export type DashStats = {
  students_total: number; students_active: number; teachers_count: number; halaqat_count: number;
  classes_today: number; classes_done_today: number; classes_upcoming_today: number; absent_today: number;
  subs_active: number; subs_expired: number; revenue: number; outstanding: number;
  branches_count: number; certs_count: number; alerts_open: number;
};

export function dashStats(): DashStats {
  const t = today();
  const s = (sql: string, params: unknown[] = []): number => get<{ c: number }>(sql, params)?.c ?? 0;
  return {
    students_total: s('SELECT COUNT(*) c FROM students WHERE status != ?', ['x']),
    students_active: s("SELECT COUNT(*) c FROM students WHERE status = 'active'"),
    teachers_count: s("SELECT COUNT(*) c FROM teachers WHERE status = 'active'"),
    halaqat_count: s("SELECT COUNT(*) c FROM halaqat WHERE status = 'active'"),
    classes_today: s('SELECT COUNT(*) c FROM classes WHERE session_date = ? AND status != ?', [t, 'cancelled']),
    classes_done_today: s("SELECT COUNT(*) c FROM classes WHERE session_date = ? AND status = 'completed'", [t]),
    classes_upcoming_today: s("SELECT COUNT(*) c FROM classes WHERE session_date = ? AND status = 'scheduled'", [t]),
    absent_today: s(`SELECT COUNT(*) c FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id WHERE cl.session_date = ? AND ca.status = 'absent'`, [t]),
    subs_active: s("SELECT COUNT(*) c FROM subscriptions WHERE status = 'active'"),
    subs_expired: s("SELECT COUNT(*) c FROM subscriptions WHERE status = 'expired'"),
    revenue: get<{ sum: number }>('SELECT COALESCE(SUM(amount),0) sum FROM payments')?.sum ?? 0,
    outstanding: get<{ sum: number }>("SELECT COALESCE(SUM(total),0) sum FROM invoices WHERE status IN ('unpaid','partial')")?.sum ?? 0,
    branches_count: s("SELECT COUNT(*) c FROM branches WHERE status = 'active'"),
    certs_count: s("SELECT COUNT(*) c FROM certificates WHERE status = 'issued'"),
    alerts_open: s("SELECT COUNT(*) c FROM system_alerts WHERE status = 'new'"),
  };
}

export function monthlyStudents(months = 8): Array<{ name: string; students: number }> {
  const rows = query<{ m: string; c: number }>(
    `SELECT substr(created_at, 1, 7) m, COUNT(*) c FROM users WHERE role = 'student' AND created_at >= date('now', ?)
     GROUP BY m ORDER BY m`, [`-${months} months`]);
  return seriesMonths(months).map((m) => ({ name: m.label, students: rows.find((r) => r.m === m.key)?.c ?? 0 }));
}

export function monthlyFinance(months = 8): Array<{ name: string; revenue: number; expenses: number }> {
  const rev = query<{ m: string; sum: number }>(`SELECT substr(paid_at, 1, 7) m, SUM(amount) sum FROM payments WHERE paid_at >= date('now', ?) GROUP BY m`, [`-${months} months`]);
  const exp = query<{ m: string; sum: number }>(`SELECT substr(spent_at, 1, 7) m, SUM(amount) sum FROM expenses WHERE spent_at >= date('now', ?) GROUP BY m`, [`-${months} months`]);
  return seriesMonths(months).map((m) => ({
    name: m.label,
    revenue: Math.round(rev.find((r) => r.m === m.key)?.sum ?? 0),
    expenses: Math.round(exp.find((r) => r.m === m.key)?.sum ?? 0),
  }));
}

function seriesMonths(months: number): Array<{ key: string; label: string }> {
  const out = [];
  const d = new Date();
  d.setUTCDate(1);
  for (let i = months - 1; i >= 0; i--) {
    const x = new Date(d);
    x.setUTCMonth(x.getUTCMonth() - i);
    out.push({
      key: `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}`,
      label: new Intl.DateTimeFormat('ar-EG', { month: 'short' }).format(x),
    });
  }
  return out;
}

export function attendanceRate(days = 30): number {
  const r = get<{ rate: number }>(
    `SELECT ROUND(100.0 * SUM(CASE WHEN ca.status IN ('present','late') THEN 1 ELSE 0 END) / COUNT(*), 1) rate
     FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id
     WHERE cl.session_date >= date('now', ?)`, [`-${days} days`]);
  return r?.rate ?? 0;
}

export function upcomingClasses(limit = 8, branchId?: number | null) {
  const t = today();
  const params: unknown[] = [t];
  let where = `WHERE cl.session_date >= ? AND cl.status = 'scheduled'`;
  if (branchId) { where += ' AND cl.branch_id = ?'; params.push(branchId); }
  return query<Record<string, unknown>>(
    `SELECT cl.id, cl.title, cl.session_date, cl.start_time, cl.end_time, cl.status, cl.class_type,
      h.name as halaqa_name, u.name as teacher_name, b.name as branch_name
     FROM classes cl LEFT JOIN halaqat h ON h.id = cl.halaqa_id
     LEFT JOIN teachers te ON te.id = cl.teacher_id LEFT JOIN users u ON u.id = te.user_id
     LEFT JOIN branches b ON b.id = cl.branch_id ${where}
     ORDER BY cl.session_date, cl.start_time LIMIT ?`, [...params, limit]);
}

export function latestPayments(limit = 6) {
  return query<Record<string, unknown>>(
    `SELECT p.id, p.amount, p.receipt_number, p.paid_at, p.method, u.name as student_name, u2.name as received_by_name
     FROM payments p JOIN students s ON s.id = p.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN users u2 ON u2.id = p.received_by ORDER BY p.paid_at DESC, p.id DESC LIMIT ?`, [limit]);
}

export function latestStudents(limit = 6) {
  return query<Record<string, unknown>>(
    `SELECT s.id, s.student_number, u.name, s.join_date, b.name as branch_name, l.name as level_name
     FROM students s JOIN users u ON u.id = s.user_id
     LEFT JOIN branches b ON b.id = s.branch_id LEFT JOIN levels l ON l.id = s.level_id
     WHERE s.status = 'active' ORDER BY s.join_date DESC, s.id DESC LIMIT ?`, [limit]);
}

export function halaqaDistribution() {
  return query<{ name: string; value: number }>(
    `SELECT h.name, COUNT(hs.student_id) value FROM halaqat h
     JOIN halaqa_students hs ON hs.halaqa_id = h.id AND hs.status = 'active'
     WHERE h.status = 'active' GROUP BY h.id ORDER BY h.id`);
}

export function teacherPerformance() {
  return query<{ name: string; classes_count: number; attendance_rate: number; students: number }>(
    `SELECT u.name,
      COUNT(DISTINCT cl.id) as classes_count,
      ROUND(100.0 * SUM(CASE WHEN ca.status IN ('present','late') THEN 1 ELSE 0 END) / NULLIF(COUNT(ca.id),0), 0) as attendance_rate,
      (SELECT COUNT(*) FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE h.teacher_id = te.id AND hs.status='active') as students
     FROM teachers te JOIN users u ON u.id = te.user_id
     LEFT JOIN classes cl ON cl.teacher_id = te.id AND cl.status = 'completed'
     LEFT JOIN class_attendance ca ON ca.class_id = cl.id
     GROUP BY te.id ORDER BY classes_count DESC LIMIT 8`);
}

export function branchComparison() {
  return query<{ name: string; students: number; teachers: number; halaqat: number; revenue: number }>(
    `SELECT b.name,
      (SELECT COUNT(*) FROM students s WHERE s.branch_id = b.id AND s.status='active') students,
      (SELECT COUNT(*) FROM teachers t WHERE t.branch_id = b.id AND t.status='active') teachers,
      (SELECT COUNT(*) FROM halaqat h WHERE h.branch_id = b.id AND h.status='active') halaqat,
      (SELECT COALESCE(SUM(p.amount),0) FROM payments p JOIN students s ON s.id = p.student_id WHERE s.branch_id = b.id) revenue
     FROM branches b WHERE b.status = 'active' ORDER BY b.id`);
}

export function certificatesPerMonth(months = 6) {
  const rows = query<{ m: string; c: number }>(`SELECT substr(issued_at, 1, 7) m, COUNT(*) c FROM certificates WHERE issued_at >= date('now', ?) GROUP BY m`, [`-${months} months`]);
  return seriesMonths(months).map((m) => ({ name: m.label, certificates: rows.find((r) => r.m === m.key)?.c ?? 0 }));
}

export function pendingCertificateRequests() {
  return query<Record<string, unknown>>(
    `SELECT cr.*, u.name as student_name, u2.name as requester_name FROM certificate_requests cr
     JOIN students s ON s.id = cr.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN users u2 ON u2.id = cr.requested_by
     WHERE cr.status = 'pending' ORDER BY cr.created_at DESC LIMIT 10`);
}

export function newApplications(limit = 6) {
  return query<Record<string, unknown>>(
    `SELECT ea.*, b.name as branch_name, l.name as level_name FROM enrollment_applications ea
     LEFT JOIN branches b ON b.id = ea.branch_id LEFT JOIN levels l ON l.id = ea.level_id
     WHERE ea.status = 'new' ORDER BY ea.created_at DESC LIMIT ?`, [limit]);
}

export function studentsNeedingFollowUp(limit = 6) {
  return query<Record<string, unknown>>(
    `SELECT sa.id, sa.title, sa.description, sa.severity, sa.subject_label, sa.entity_type, sa.entity_id, sa.created_at
     FROM system_alerts sa WHERE sa.status = 'new' ORDER BY
     CASE sa.severity WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, sa.created_at DESC LIMIT ?`, [limit]);
}

export function teachersToday() {
  return query<Record<string, unknown>>(
    `SELECT u.name, COUNT(cl.id) as classes_count, GROUP_CONCAT(cl.start_time) as times
     FROM classes cl JOIN teachers te ON te.id = cl.teacher_id JOIN users u ON u.id = te.user_id
     WHERE cl.session_date = ? AND cl.status != 'cancelled'
     GROUP BY te.id ORDER BY classes_count DESC`, [today()]);
}

export function currency(): string { return setting('currency', 'EGP'); }

/* ===== لوحة المعلم ===== */
export function teacherDash(teacherId: number) {
  const t = today();
  const s = (sql: string, p: unknown[] = []): number => get<{ c: number }>(sql, p)?.c ?? 0;
  return {
    students: s(`SELECT COUNT(*) c FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE h.teacher_id = ? AND hs.status='active'`, [teacherId]),
    halaqat: s(`SELECT COUNT(*) c FROM halaqat WHERE teacher_id = ? AND status='active'`, [teacherId]),
    classes_today: s(`SELECT COUNT(*) c FROM classes WHERE teacher_id = ? AND session_date = ? AND status != 'cancelled'`, [teacherId, t]),
    upcoming: s(`SELECT COUNT(*) c FROM classes WHERE teacher_id = ? AND session_date > ? AND status='scheduled'`, [teacherId, t]),
    absent_today: s(`SELECT COUNT(*) c FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id WHERE cl.teacher_id = ? AND cl.session_date = ? AND ca.status='absent'`, [teacherId, t]),
    pending_audio: s(`SELECT COUNT(*) c FROM audio_records WHERE teacher_id = ? AND status IN ('new','in_review')`, [teacherId]),
    assignments_to_grade: s(`SELECT COUNT(*) c FROM assignment_submissions asub JOIN assignments a ON a.id = asub.assignment_id WHERE a.teacher_id = ? AND asub.status != 'graded'`, [teacherId]),
    due_exams: s(`SELECT COUNT(*) c FROM exams WHERE teacher_id = ? AND status='scheduled' AND exam_date <= ?`, [teacherId, t]),
    completed_classes: s(`SELECT COUNT(*) c FROM classes WHERE teacher_id = ? AND status='completed'`, [teacherId]),
  };
}

/* ===== لوحة الطالب ===== */
export function studentDash(studentId: number) {
  const t = today();
  const s = (sql: string, p: unknown[] = []): number => get<{ c: number }>(sql, p)?.c ?? 0;
  const nextClass = get<Record<string, unknown>>(
    `SELECT cl.id, cl.title, cl.session_date, cl.start_time, cl.end_time, u.name as teacher_name, cl.meeting_url
     FROM classes cl LEFT JOIN halaqat h ON h.id = cl.halaqa_id LEFT JOIN teachers te ON te.id = cl.teacher_id LEFT JOIN users u ON u.id = te.user_id
     WHERE cl.halaqa_id IN (SELECT halaqa_id FROM halaqa_students WHERE student_id = ? AND status='active')
       AND cl.session_date >= ? AND cl.status='scheduled' ORDER BY cl.session_date, cl.start_time LIMIT 1`, [studentId, t]);
  const plan = get<Record<string, unknown>>(
    `SELECT mp.*, COUNT(*) OVER () FROM memorization_plans mp WHERE mp.student_id = ? AND mp.status='in_progress' ORDER BY mp.id DESC LIMIT 1`, [studentId]);
  const avg = get<{ avg: number }>("SELECT ROUND(AVG(overall_score),1) avg FROM periodic_assessments WHERE student_id = ? AND status != 'draft'", [studentId]);
  return {
    nextClass,
    plan,
    avgAssessment: avg?.avg ?? null,
    assignments_due: s(`SELECT COUNT(*) c FROM assignment_targets at2 JOIN assignments a ON a.id = at2.assignment_id
      WHERE at2.student_id = ? AND a.due_date >= ? AND a.id NOT IN (SELECT assignment_id FROM assignment_submissions WHERE student_id = ?)`, [studentId, t, studentId]),
    pending_audio: s(`SELECT COUNT(*) c FROM audio_records WHERE student_id = ? AND status IN ('new','in_review')`, [studentId]),
    attended_last30: s(`SELECT COUNT(*) c FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id
      WHERE ca.student_id = ? AND cl.session_date >= date('now','-30 days') AND ca.status IN ('present','late')`, [studentId]),
    missed_last30: s(`SELECT COUNT(*) c FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id
      WHERE ca.student_id = ? AND cl.session_date >= date('now','-30 days') AND ca.status = 'absent'`, [studentId]),
    certificates: s(`SELECT COUNT(*) c FROM certificates WHERE student_id = ? AND status='issued'`, [studentId]),
  };
}

/* ===== لوحة ولي الأمر ===== */
export function parentChildren(parentId: number) {
  return query<Record<string, unknown>>(
    `SELECT s.id, s.student_number, u.name, s.status, s.memorization_level,
      b.name as branch_name, l.name as level_name,
      (SELECT h.name FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE hs.student_id = s.id AND hs.status='active' LIMIT 1) as halaqa_name,
      (SELECT u2.name FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id JOIN teachers t ON t.id = h.teacher_id JOIN users u2 ON u2.id = t.user_id WHERE hs.student_id = s.id AND hs.status='active' LIMIT 1) as teacher_name,
      (SELECT ROUND(AVG(overall_score),0) FROM periodic_assessments pa WHERE pa.student_id = s.id AND pa.status != 'draft') as avg_assessment,
      (SELECT COUNT(*) FROM certificates c WHERE c.student_id = s.id AND c.status='issued') as certificates,
      (SELECT COALESCE(SUM(inv.total),0) FROM invoices inv WHERE inv.student_id = s.id AND inv.status IN ('unpaid','partial')) as outstanding,
      (SELECT COUNT(*) FROM class_attendance ca JOIN classes cl ON cl.id = ca.class_id WHERE ca.student_id = s.id AND cl.session_date >= date('now','-30 days') AND ca.status='absent') as absences
     FROM student_parents sp JOIN students s ON s.id = sp.student_id
     JOIN users u ON u.id = s.user_id
     LEFT JOIN branches b ON b.id = s.branch_id LEFT JOIN levels l ON l.id = s.level_id
     WHERE sp.parent_id = ? ORDER BY s.id`, [parentId]);
}
