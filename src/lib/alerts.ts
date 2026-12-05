import { get, query, run } from './db';
import { today, addDays } from './utils';

export type AlertRuleRow = {
  id: number; rule_key: string; name: string; category: string; description: string; severity: string;
  config_json: string; cooldown_hours: number; enabled: number; action_hint: string;
};

const DEFAULT_RULES: Array<Omit<AlertRuleRow, 'id'>> = [
  { rule_key: 'repeated_absence', name: 'غياب الطالب المتكرر', category: 'academic', description: 'غياب الطالب عدد مرات متجاوز الحد المسموح خلال آخر 30 يومًا.', severity: 'high', config_json: '{"absence_count":3,"window_days":30}', cooldown_hours: 72, enabled: 1, action_hint: 'التواصل مع ولي الأمر ومناقشة أسباب الغياب' },
  { rule_key: 'assessment_decline', name: 'انخفاض مستوى الطالب', category: 'academic', description: 'انخفاض نتيجة آخر تقييم دوري عن التقييم السابق بأكثر من النسبة المحددة.', severity: 'medium', config_json: '{"decline_percent":10}', cooldown_hours: 168, enabled: 1, action_hint: 'مراجعة خطة الطالب مع المعلم وإعادة تقييم الخطة' },
  { rule_key: 'plan_delay', name: 'تأخر خطة الحفظ', category: 'academic', description: 'تجاوز التاريخ المستهدف لخطة حفظ دون إنجازها.', severity: 'medium', config_json: '{}', cooldown_hours: 168, enabled: 1, action_hint: 'إعادة جدولة الخطة أو دعم الطالب' },
  { rule_key: 'recitation_late', name: 'تأخر الطالب في التسميع', category: 'academic', description: 'لم يرسل الطالب أي تسميع خلال العدد المحدد من الأيام.', severity: 'medium', config_json: '{"days":10}', cooldown_hours: 96, enabled: 1, action_hint: 'تذكير الطالب بجدول التسميع الأسبوعي' },
  { rule_key: 'assignment_low', name: 'انخفاض إنجاز الواجبات', category: 'academic', description: 'نسبة الواجبات المسلَّمة أقل من الحد المحدد.', severity: 'low', config_json: '{"min_percent":50}', cooldown_hours: 168, enabled: 1, action_hint: 'متابعة الواجبات مع الطالب وولي الأمر' },
  { rule_key: 'report_missing', name: 'عدم تسجيل تقرير الحصة', category: 'academic', description: 'حصة مكتملة لم يسجل المعلم تقريرها.', severity: 'low', config_json: '{}', cooldown_hours: 24, enabled: 1, action_hint: 'تذكير المعلم بتسجيل تقرير الحصة' },
  { rule_key: 'halaqa_no_teacher', name: 'حلقة بدون معلم', category: 'admin', description: 'حلقة نشطة لم يتم تعيين معلم لها.', severity: 'high', config_json: '{}', cooldown_hours: 72, enabled: 1, action_hint: 'تعيين معلم مسؤول للحلقة' },
  { rule_key: 'class_conflict', name: 'تعارض مواعيد الحصص', category: 'admin', description: 'حصص مجدولة تتعارض في التوقيت لنفس المعلم أو الحلقة.', severity: 'high', config_json: '{}', cooldown_hours: 6, enabled: 1, action_hint: 'تعديل مواعيد الحصص المتعارضة' },
  { rule_key: 'halaqa_over_capacity', name: 'تجاوز سعة الحلقة', category: 'admin', description: 'عدد طلاب الحلقة يتجاوز السعة المحددة.', severity: 'medium', config_json: '{}', cooldown_hours: 72, enabled: 1, action_hint: 'زيادة السعة أو توزيع الطلاب على حلقات أخرى' },
  { rule_key: 'pending_applications', name: 'طلبات تسجيل تنتظر المراجعة', category: 'admin', description: 'طلبات تسجيل جديدة لم تتم مراجعتها.', severity: 'medium', config_json: '{"hours":24}', cooldown_hours: 24, enabled: 1, action_hint: 'مراجعة طلبات التسجيل واتخاذ القرار' },
  { rule_key: 'subscription_expiring', name: 'اقتراب انتهاء الاشتراك', category: 'financial', description: 'اشتراك ينتهي خلال الأيام القادمة.', severity: 'medium', config_json: '{"days_before":7}', cooldown_hours: 72, enabled: 1, action_hint: 'التواصل مع ولي الأمر لتجديد الاشتراك' },
  { rule_key: 'overdue_invoice', name: 'فاتورة غير مسددة متأخرة', category: 'financial', description: 'فاتورة تجاوزت تاريخ الاستحقاق دون سداد كامل.', severity: 'high', config_json: '{}', cooldown_hours: 72, enabled: 1, action_hint: 'استحقاق التحصيل لدى المحاسب' },
  { rule_key: 'expired_subscription', name: 'اشتراك منتهٍ غير مجدد', category: 'financial', description: 'انتهى اشتراك الطالب دون تجديد.', severity: 'medium', config_json: '{}', cooldown_hours: 168, enabled: 1, action_hint: 'مراجعة حالة الطالب وإبلاغ ولي الأمر' },
];

export function ensureAlertRules() {
  const count = get<{ c: number }>('SELECT COUNT(*) as c FROM alert_rules')?.c ?? 0;
  if (count === 0) {
    for (const r of DEFAULT_RULES) {
      run('INSERT INTO alert_rules(rule_key, name, category, description, severity, config_json, cooldown_hours, enabled, action_hint) VALUES(?,?,?,?,?,?,?,?,?)',
        [r.rule_key, r.name, r.category, r.description, r.severity, r.config_json, r.cooldown_hours, r.enabled, r.action_hint]);
    }
  }
}

/** تنبيه مع منع التكرار: لا يُنشأ تنبيه جديد لنفس المفتاح قبل انتهاء فترة التهدئة. */
function fireAlert(rule: AlertRuleRow, subjectLabel: string, description: string, entityType: string, entityId: string | number) {
  const dedupKey = `${rule.rule_key}:${entityType}:${entityId}`;
  const existing = get<{ created_at: string }>('SELECT created_at FROM system_alerts WHERE dedup_key = ?', [dedupKey]);
  if (existing) {
    const ageHours = (Date.now() - new Date(existing.created_at.replace(' ', 'T') + 'Z').getTime()) / 3600000;
    if (ageHours < rule.cooldown_hours) return;
    run('DELETE FROM system_alerts WHERE dedup_key = ?', [dedupKey]);
  }
  run(`INSERT INTO system_alerts(rule_key, category, severity, title, description, entity_type, entity_id, subject_label, suggested_action, status, dedup_key)
       VALUES(?,?,?,?,?,?,?,?,?, 'new', ?)`,
    [rule.rule_key, rule.category, rule.severity, rule.name, description, entityType, String(entityId), subjectLabel, rule.action_hint, dedupKey]);
}

function cfg(rule: AlertRuleRow, key: string, fallback: number): number {
  try { const c = JSON.parse(rule.config_json || '{}'); const v = c[key]; return typeof v === 'number' ? v : fallback; } catch { return fallback; }
}

export function runAlertScan(): { fired: number } {
  ensureAlertRules();
  const rules = query<AlertRuleRow>('SELECT * FROM alert_rules WHERE enabled = 1');
  const t = today();
  let fired = 0;
  const before = () => (get<{ c: number }>('SELECT COUNT(*) as c FROM system_alerts')?.c ?? 0);

  const absence = rules.find((r) => r.rule_key === 'repeated_absence');
  if (absence) {
    const days = cfg(absence, 'window_days', 30);
    const need = cfg(absence, 'absence_count', 3);
    const since = addDays(t, -days);
    const rows = query<{ student_id: number; name: string; c: number }>(
      `SELECT ca.student_id, u.name, COUNT(*) c FROM class_attendance ca
       JOIN students s ON s.id = ca.student_id JOIN users u ON u.id = s.user_id
       JOIN classes cl ON cl.id = ca.class_id
       WHERE ca.status = 'absent' AND cl.session_date >= ? GROUP BY ca.student_id HAVING c >= ?`, [since, need]);
    for (const row of rows) fireAlert(absence, row.name, `تم تسجيل غياب الطالب ${row.c} مرات خلال آخر ${days} يومًا.`, 'student', row.student_id);
  }

  const decline = rules.find((r) => r.rule_key === 'assessment_decline');
  if (decline) {
    const pct = cfg(decline, 'decline_percent', 10);
    const rows = query<{ id: number; student_id: number; name: string; overall_score: number; prev_score: number }>(
      `SELECT pa.id, pa.student_id, u.name, pa.overall_score,
              (SELECT prev.overall_score FROM periodic_assessments prev
                WHERE prev.student_id = pa.student_id AND prev.id < pa.id AND prev.status != 'draft'
                ORDER BY prev.period_end DESC LIMIT 1) as prev_score
       FROM periodic_assessments pa JOIN students s ON s.id = pa.student_id JOIN users u ON u.id = s.user_id
       WHERE pa.status != 'draft'
         AND pa.period_end >= date('now', '-60 days')
         AND pa.overall_score < (SELECT prev.overall_score FROM periodic_assessments prev
                WHERE prev.student_id = pa.student_id AND prev.id < pa.id AND prev.status != 'draft'
                ORDER BY prev.period_end DESC LIMIT 1) * (1 - ? / 100.0)`, [pct]);
    for (const row of rows) {
      if (row.prev_score == null) continue;
      fireAlert(decline, row.name, `انخفض تقييم الطالب من ${Math.round(row.prev_score)}% إلى ${Math.round(row.overall_score)}%.`, 'student', row.student_id);
    }
  }

  const planDelay = rules.find((r) => r.rule_key === 'plan_delay');
  if (planDelay) {
    const rows = query<{ id: number; student_id: number; name: string; target_date: string; surah: number }>(
      `SELECT mp.id, mp.student_id, u.name, mp.target_date, mp.surah FROM memorization_plans mp
       JOIN students s ON s.id = mp.student_id JOIN users u ON u.id = s.user_id
       WHERE mp.status = 'in_progress' AND mp.target_date IS NOT NULL AND mp.target_date < ?`, [t]);
    for (const row of rows) fireAlert(planDelay, row.name, `خطة حفظ السورة رقم ${row.surah} تجاوزت تاريخ الاستهداف (${row.target_date}) ولم تكتمل.`, 'memorization_plan', row.id);
  }

  const recLate = rules.find((r) => r.rule_key === 'recitation_late');
  if (recLate) {
    const days = cfg(recLate, 'days', 10);
    const since = addDays(t, -days);
    const rows = query<{ student_id: number; name: string; last: string }>(
      `SELECT s.id student_id, u.name, COALESCE(MAX(ar.created_at), '') last
       FROM students s JOIN users u ON u.id = s.user_id
       LEFT JOIN audio_records ar ON ar.student_id = s.id
       WHERE s.status = 'active' AND s.id IN (SELECT student_id FROM halaqa_students WHERE status='active')
       GROUP BY s.id HAVING (MAX(ar.created_at) IS NULL OR MAX(ar.created_at) < ?)`, [since.replace('T', ' ')]);
    for (const row of rows) fireAlert(recLate, row.name, `لم يرسل الطالب أي تسجيل تسميع منذ أكثر من ${days} يومًا.`, 'student', row.student_id);
  }

  const assignLow = rules.find((r) => r.rule_key === 'assignment_low');
  if (assignLow) {
    const minPct = cfg(assignLow, 'min_percent', 50);
    const rows = query<{ student_id: number; name: string; total: number; submitted: number }>(
      `SELECT s.id student_id, u.name, COUNT(at2.student_id) total,
              COUNT(CASE WHEN asub.id IS NOT NULL THEN 1 END) submitted
       FROM students s JOIN users u ON u.id = s.user_id
       JOIN assignment_targets at2 ON at2.student_id = s.id
       JOIN assignments a ON a.id = at2.assignment_id AND a.due_date IS NOT NULL AND a.due_date < ?
       LEFT JOIN assignment_submissions asub ON asub.assignment_id = a.id AND asub.student_id = s.id
       GROUP BY s.id HAVING total > 0 AND (submitted * 100.0 / total) < ?`, [t, minPct]);
    for (const row of rows) fireAlert(assignLow, row.name, `سلَّم الطالب ${row.submitted} من ${row.total} واجبات مطلوبة (${Math.round((row.submitted * 100) / row.total)}%).`, 'student', row.student_id);
  }

  const reportMissing = rules.find((r) => r.rule_key === 'report_missing');
  if (reportMissing) {
    const rows = query<{ id: number; title: string; session_date: string }>(
      `SELECT c.id, c.title, c.session_date FROM classes c
       WHERE c.status = 'completed' AND (c.report IS NULL OR c.report = '') AND c.session_date >= date('now', '-7 days')`);
    for (const row of rows) fireAlert(reportMissing, row.title || `حصة ${row.session_date}`, `حصة بتاريخ ${row.session_date} مكتملة بدون تقرير معلم.`, 'class', row.id);
  }

  const noTeacher = rules.find((r) => r.rule_key === 'halaqa_no_teacher');
  if (noTeacher) {
    const rows = query<{ id: number; name: string }>(
      `SELECT id, name FROM halaqat WHERE status = 'active' AND (teacher_id IS NULL OR teacher_id NOT IN (SELECT id FROM teachers WHERE status='active'))`);
    for (const row of rows) fireAlert(noTeacher, row.name, 'حلقة نشطة بدون معلم مسؤول.', 'halaqa', row.id);
  }

  const conflictRule = rules.find((r) => r.rule_key === 'class_conflict');
  if (conflictRule) {
    const rows = query<{ tid: number; sd: string }>(
      `SELECT a.teacher_id tid, a.session_date sd FROM classes a JOIN classes b
       ON a.teacher_id = b.teacher_id AND a.id < b.id AND a.session_date = b.session_date
       AND a.status = 'scheduled' AND b.status = 'scheduled'
       WHERE a.teacher_id IS NOT NULL AND time(a.start_time) < time(b.end_time) AND time(b.start_time) < time(a.end_time) GROUP BY a.teacher_id, a.session_date`);
    for (const row of rows) fireAlert(conflictRule, `معلم رقم ${row.tid} — ${row.sd}`, `تعارض مواعيد حصص للمعلم في نفس اليوم ${row.sd}.`, 'teacher', row.tid);
  }

  const overCap = rules.find((r) => r.rule_key === 'halaqa_over_capacity');
  if (overCap) {
    const rows = query<{ id: number; name: string; cnt: number; capacity: number }>(
      `SELECT h.id, h.name, h.capacity, COUNT(hs.student_id) cnt FROM halaqat h
       JOIN halaqa_students hs ON hs.halaqa_id = h.id AND hs.status = 'active'
       WHERE h.status = 'active' GROUP BY h.id HAVING cnt > capacity`);
    for (const row of rows) fireAlert(overCap, row.name, `عدد الطلاب (${row.cnt}) يتجاوز السعة المحددة (${row.capacity}).`, 'halaqa', row.id);
  }

  const pendingApps = rules.find((r) => r.rule_key === 'pending_applications');
  if (pendingApps) {
    const c = get<{ c: number }>("SELECT COUNT(*) c FROM enrollment_applications WHERE status = 'new'")?.c ?? 0;
    if (c > 0) fireAlert(pendingApps, 'طلبات التسجيل', `يوجد ${c} طلب تسجيل جديد بانتظار المراجعة.`, 'enrollment', 'pending');
  }

  const expiring = rules.find((r) => r.rule_key === 'subscription_expiring');
  if (expiring) {
    const days = cfg(expiring, 'days_before', 7);
    const until = addDays(t, days);
    const rows = query<{ id: number; student_id: number; name: string; end_date: string }>(
      `SELECT sub.id, sub.student_id, u.name, sub.end_date FROM subscriptions sub
       JOIN students s ON s.id = sub.student_id JOIN users u ON u.id = s.user_id
       WHERE sub.status = 'active' AND sub.end_date >= ? AND sub.end_date <= ?`, [t, until]);
    for (const row of rows) fireAlert(expiring, row.name, `اشتراك الطالب ينتهي بتاريخ ${row.end_date}.`, 'subscription', row.id);
  }

  const overdue = rules.find((r) => r.rule_key === 'overdue_invoice');
  if (overdue) {
    const rows = query<{ id: number; invoice_number: string; student_id: number; name: string; due_date: string; total: number }>(
      `SELECT inv.id, inv.invoice_number, inv.student_id, u.name, inv.due_date, inv.total FROM invoices inv
       JOIN students s ON s.id = inv.student_id JOIN users u ON u.id = s.user_id
       WHERE inv.status IN ('unpaid','partial') AND inv.due_date IS NOT NULL AND inv.due_date < ?`, [t]);
    for (const row of rows) fireAlert(overdue, row.name, `الفاتورة ${row.invoice_number} تجاوزت تاريخ الاستحقاق (${row.due_date}) ومبلغها ${Math.round(row.total)} لم يُسدد كاملًا.`, 'invoice', row.id);
  }

  const expired = rules.find((r) => r.rule_key === 'expired_subscription');
  if (expired) {
    const rows = query<{ id: number; student_id: number; name: string; end_date: string }>(
      `SELECT sub.id, sub.student_id, u.name, sub.end_date FROM subscriptions sub
       JOIN students s ON s.id = sub.student_id JOIN users u ON u.id = s.user_id
       WHERE sub.status = 'active' AND sub.end_date < ?`, [t]);
    for (const row of rows) fireAlert(expired, row.name, `انتهى اشتراك الطالب بتاريخ ${row.end_date} دون تجديد.`, 'subscription', row.id);
  }

  fired = (get<{ c: number }>('SELECT COUNT(*) as c FROM system_alerts')?.c ?? 0) - before();
  return { fired: Math.max(0, fired) };
}
