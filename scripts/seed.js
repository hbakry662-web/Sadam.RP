// بيانات تجريبية أوّلية — Jeel Al-Quran
// تُنشأ مرة واحدة فقط، وتوضّح وظائف النظام ببيانات واضحة أنها تجريبية.
'use strict';
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = process.env.JEEL_DB || path.join(DATA_DIR, 'jeel.db');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec(fs.readFileSync(path.join(process.cwd(), 'src/lib/schema.sql'), 'utf8'));

// ---------- helpers ----------
let _seed = 42;
function rnd() { _seed = (_seed * 1103515245 + 12345) % 2147483648; return _seed / 2147483648; }
function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
function pick(arr) { return arr[ri(0, arr.length - 1)]; }
function hashPassword(password) {
  const { randomBytes, scryptSync } = require('node:crypto');
  const salt = randomBytes(16).toString('hex');
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
const today = new Date().toISOString().slice(0, 10);
function addDays(d, n) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
function stamp(d) { return d + ' ' + pick(['16:00:00', '16:30:00', '17:00:00', '18:00:00', '19:00:00']); }
function monthOffset(n) { const x = new Date(); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 10); }

const already = db.prepare("SELECT value FROM institution_settings WHERE key='seed_version'").get();
if (already) { console.log('قاعدة البيانات مهيأة مسبقًا — تم تخطي البذر.'); process.exit(0); }

const DEMO_PASSWORD = 'Jeel@2026';
const hash = hashPassword(DEMO_PASSWORD);

// ---------- RBAC ----------
const PERMS = [
  ['dashboard.view', 'عرض لوحة التحكم'], ['students.view', 'عرض الطلاب'], ['students.manage', 'إدارة الطلاب'],
  ['teachers.view', 'عرض المعلمين'], ['teachers.manage', 'إدارة المعلمين'], ['parents.view', 'عرض أولياء الأمور'], ['parents.manage', 'إدارة أولياء الأمور'],
  ['halaqat.view', 'عرض الحلقات'], ['halaqat.manage', 'إدارة الحلقات'], ['classes.view', 'عرض الحصص'], ['classes.manage', 'إدارة الحصص'],
  ['schedule.view', 'عرض الجداول'], ['schedule.manage', 'إدارة الجداول'], ['attendance.view', 'عرض الحضور'], ['attendance.record', 'تسجيل الحضور'],
  ['memorization.view', 'عرض خطط الحفظ'], ['memorization.manage', 'إدارة خطط الحفظ'],
  ['recitations.view', 'عرض التسجيلات'], ['recitations.review', 'تقييم التسجيلات'], ['recitations.archive', 'إدارة الأرشيف'],
  ['exams.view', 'عرض الاختبارات'], ['exams.manage', 'إدارة الاختبارات'],
  ['assessments.view', 'عرض التقييمات'], ['assessments.manage', 'إضافة التقييمات'], ['assessments.review', 'اعتماد التقييمات'],
  ['assignments.view', 'عرض الواجبات'], ['assignments.manage', 'إدارة الواجبات'],
  ['materials.view', 'عرض المحتوى'], ['materials.manage', 'إدارة المحتوى'],
  ['finance.view', 'عرض البيانات المالية'], ['finance.manage', 'إدارة المالية'], ['finance.teacher_payments', 'مستحقات المعلمين'],
  ['reports.view', 'التقارير'], ['branches.view', 'عرض الفروع'], ['branches.manage', 'إدارة الفروع'],
  ['users.manage', 'إدارة المستخدمين'], ['settings.manage', 'إعدادات النظام'], ['audit.view', 'سجل العمليات'],
  ['certificates.view', 'عرض الشهادات'], ['certificates.request', 'ترشيح طالب'], ['certificates.approve', 'اعتماد الشهادات'], ['certificates.issue', 'إصدار الشهادات'], ['certificates.revoke', 'إلغاء الشهادات'],
  ['enrollment.view', 'عرض طلبات التسجيل'], ['enrollment.manage', 'إدارة طلبات التسجيل'],
  ['alerts.view', 'عرض التنبيهات'], ['alerts.handle', 'معالجة التنبيهات'], ['messages.use', 'المراسلات'],
];
for (const [k, n] of PERMS) db.prepare('INSERT OR IGNORE INTO permissions(key, name_ar) VALUES(?,?)').run(k, n);

const ROLES = [
  ['super_admin', 'المدير العام', 1], ['admin', 'مسؤول إداري', 1], ['supervisor', 'مشرف أكاديمي', 1],
  ['accountant', 'محاسب', 1], ['branch_manager', 'مدير فرع', 1], ['teacher', 'معلم', 0], ['student', 'طالب', 0], ['parent', 'ولي أمر', 0],
];
for (const [k, n, s] of ROLES) db.prepare('INSERT OR IGNORE INTO roles(key, name_ar, is_staff) VALUES(?,?,?)').run(k, n, s);

const ROLE_PERMS_MAP = {
  super_admin: PERMS.map(p => p[0]),
  admin: ['dashboard.view','students.view','students.manage','teachers.view','teachers.manage','parents.view','parents.manage','halaqat.view','halaqat.manage','classes.view','classes.manage','schedule.view','schedule.manage','attendance.view','attendance.record','memorization.view','memorization.manage','recitations.view','recitations.review','exams.view','exams.manage','assessments.view','assessments.review','assignments.view','assignments.manage','materials.view','materials.manage','finance.view','reports.view','branches.view','certificates.view','certificates.approve','certificates.issue','enrollment.view','enrollment.manage','alerts.view','alerts.handle','messages.use'],
  supervisor: ['dashboard.view','students.view','teachers.view','halaqat.view','classes.view','schedule.view','attendance.view','memorization.view','recitations.view','recitations.review','exams.view','assessments.view','assessments.review','assignments.view','reports.view','branches.view','certificates.view','certificates.approve','alerts.view','alerts.handle','messages.use'],
  accountant: ['dashboard.view','students.view','finance.view','finance.manage','finance.teacher_payments','reports.view','branches.view','alerts.view','messages.use'],
  branch_manager: ['dashboard.view','students.view','students.manage','teachers.view','teachers.manage','parents.view','parents.manage','halaqat.view','halaqat.manage','classes.view','classes.manage','schedule.view','schedule.manage','attendance.view','attendance.record','memorization.view','recitations.view','exams.view','exams.manage','assessments.view','assignments.view','assignments.manage','materials.view','reports.view','branches.view','enrollment.view','enrollment.manage','certificates.view','alerts.view','alerts.handle','messages.use'],
  teacher: ['dashboard.view','students.view','halaqat.view','classes.view','schedule.view','attendance.view','attendance.record','memorization.view','memorization.manage','recitations.view','recitations.review','exams.view','exams.manage','assessments.view','assessments.manage','assignments.view','assignments.manage','materials.view','reports.view','certificates.view','certificates.request','alerts.view','messages.use'],
  student: ['dashboard.view','recitations.view','assignments.view','materials.view','certificates.view','messages.use'],
  parent: ['dashboard.view','recitations.view','assignments.view','materials.view','certificates.view','finance.view','messages.use'],
};
for (const [rk, list] of Object.entries(ROLE_PERMS_MAP)) for (const p of list) db.prepare('INSERT OR IGNORE INTO role_permissions(role_key, permission_key) VALUES(?,?)').run(rk, p);

// ---------- settings ----------
const SETTINGS = [
  ['institution_name', 'جيل القرآن'], ['institution_tagline', 'جيل يتلو القرآن، ويتعلمه، ويعمل به'],
  ['institution_email', 'info@jeelalquran.org'], ['institution_phone', '+20 100 000 0000'],
  ['institution_address', 'أسيوط — جمهورية مصر العربية'], ['currency', 'EGP'], ['timezone', 'Africa/Cairo'],
  ['academic_year', '1447 هـ / 2025-2026 م'], ['work_days', '[0,1,2,3,4,6]'], ['work_hours', '09:00-21:00'],
  ['audio_policy_max_mb', '20'], ['audio_policy_types', 'audio/webm,audio/ogg,audio/mpeg,audio/mp4,audio/wav'],
  ['audio_retention_days', '180'], ['audio_allow_download', '1'], ['audio_require_consent', '1'],
  ['messaging_parent_teacher', '1'], ['messaging_teacher_student', '1'], ['messaging_admin_all', '1'],
  ['alert_absence_threshold', '3'], ['alert_subscription_days', '7'], ['demo_mode', '1'], ['seed_version', '1'],
  ['default_meeting_url', ''], ['meeting_provider', 'manual'],
];
for (const [k, v] of SETTINGS) db.prepare('INSERT OR IGNORE INTO institution_settings(key, value) VALUES(?,?)').run(k, v);
db.prepare('INSERT OR IGNORE INTO academic_years(name, start_date, end_date, is_current) VALUES(?,?,?,1)').run('1447 هـ / 2025-2026', '2025-09-01', '2026-06-30');

// ---------- branches ----------
const insBranch = db.prepare('INSERT INTO branches(code, name, address, phone, email, status, created_at) VALUES(?,?,?,?,?,?,?)');
const b1 = insBranch.run('JQ-01', 'الفرع الرئيسي — أسيوط', 'أسيوط — شارع الهلالي', '088 000 0000', 'assuit@jeelalquran.org', 'active', stamp(monthOffset(-9))).lastInsertRowid;
const b2 = insBranch.run('JQ-02', 'فرع الجونة', 'الجونة — الأقصر', '095 000 0000', 'elgouna@jeelalquran.org', 'active', stamp(monthOffset(-6))).lastInsertRowid;

// ---------- users ----------
const insUser = db.prepare('INSERT INTO users(email, password_hash, name, role, phone, branch_id, status, created_at) VALUES(?,?,?,?,?,?,?,?)');
function mkUser(email, name, role, phone, branch, created) {
  return insUser.run(email, hash, name, role, phone, branch, 'active', stamp(created)).lastInsertRowid;
}
const adminU = mkUser('admin@jeel.demo', 'أحمد بن محمد الهلالي', 'super_admin', '+20 111 111 1111', b1, monthOffset(-10));
const admU = mkUser('management@jeel.demo', 'سارة عبد الرحمن', 'admin', '+20 111 111 1112', b1, monthOffset(-10));
const supU = mkUser('supervisor@jeel.demo', 'عبد الله الشريف', 'supervisor', '+20 111 111 1113', b1, monthOffset(-9));
const accU = mkUser('finance@jeel.demo', 'محمود فتحي', 'accountant', '+20 111 111 1114', b1, monthOffset(-9));
const bmU = mkUser('branch@jeel.demo', 'خالد الجندي', 'branch_manager', '+20 111 111 1115', b2, monthOffset(-6));

const TEACHER_NAMES = ['يوسف الطويل', 'منى سيد أحمد', 'عمر عبد العزيز', 'هدى مصطفى', 'طارق السيد', 'فاطمة الزهراء إبراهيم'];
const teachers = [];
TEACHER_NAMES.forEach((name, i) => {
  const u = mkUser(`teacher${i + 1}@jeel.demo`, name, 'teacher', `+20 122 222 22${i + 10}`, i < 4 ? b1 : b2, monthOffset(-8 + i));
  const t = db.prepare('INSERT INTO teachers(user_id, teacher_number, branch_id, specialty, qualification, bio, join_date, status, salary_amount) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(u, `T-2026-${String(i + 1).padStart(3, '0')}`, i < 4 ? b1 : b2, pick(['تجويد', 'حفظ ومراجعة', 'قراءات', 'سماع']),
      pick(['إجازة في القراءات العشر', 'ليسانس معاهد إسلامية', 'دبلوم تعليم القرآن', 'إجازة حفظ كامل']),
      'معلم قرآن متخصص في تعليم الحفظ والتجويد عن بُعد', monthOffset(-8 + i), 'active', ri(3500, 6000)).lastInsertRowid;
  teachers.push(t);
});

const LEVELS = ['تمهيدي', 'مبتدئ', 'متوسط', 'متقدم', 'متقن'];
const levelIds = LEVELS.map((name, i) => db.prepare('INSERT INTO levels(name, order_index, description) VALUES(?,?,?)').run(name, i, 'مستوى تعليمي في حفظ القرآن').lastInsertRowid);

const BOYS = ['محمد أحمد سيد', 'عبد الرحمن خليل', 'ياسين مرتجى', 'آدم ياسر', 'حسن عبد الله', 'علي محمود', 'زين العابدين سمير', 'إبراهيم سعاد', 'حمزة عادل', 'سيف الدين نور', 'مالك رزق', 'معاذ شعبان', 'أنس جميل', 'بلال شريف', 'طه فاروق', 'عمران وسيم'];
const GIRLS = ['مريم عبد الحميد', 'عائشة السعيد', 'فاطمة ياسين', 'رقية محسن', 'سارة صابر', 'جميلة فؤاد', 'نور الهدى طلعت', 'أسماء ثابت', 'رقية قاسم', 'لينا عصام', 'حبيبة الشافعي', 'سلمى عبد الباسط'];
const studentUsers = [];
function mkStudent(name, gender, branch, level, created, email) {
  const u = mkUser(email, name, 'student', null, branch, created);
  const num = `S-2026-${String(studentUsers.length + 1).padStart(3, '0')}`;
  const s = db.prepare('INSERT INTO students(user_id, student_number, branch_id, level_id, gender, birth_date, join_date, memorization_level, status, address) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run(u, num, branch, level, gender, `${ri(2009, 2015)}-0${ri(1, 9)}-1${ri(0, 9)}`, created, pick(['beginner', 'intermediate', 'advanced']), 'active', pick(['أسيوط', 'الجونة', 'ديروط', 'أبنوب'])).lastInsertRowid;
  studentUsers.push({ u, s, name });
  return s;
}
let idx = 0;
const allStudents = [];
for (const name of BOYS) { const s = mkStudent(name, 'male', idx < 12 ? b1 : b2, levelIds[idx % 5], monthOffset(-8 + Math.floor(idx / 3)), `student${idx + 1}@jeel.demo`); allStudents.push(s); idx++; }
for (const name of GIRLS) { const s = mkStudent(name, 'female', idx < 12 ? b1 : b2, levelIds[idx % 5], monthOffset(-8 + Math.floor(idx / 3)), `student${idx + 1}@jeel.demo`); allStudents.push(s); idx++; }

// parent with 2 children + other parents
const parentU = mkUser('parent@jeel.demo', 'كامل عبد الحميد', 'parent', '+20 133 333 3333', b1, monthOffset(-5));
const parentId = db.prepare('INSERT INTO parents(user_id, relation) VALUES(?,?)').run(parentU, 'والد').lastInsertRowid;
db.prepare('INSERT INTO student_parents(student_id, parent_id, is_primary) VALUES(?,?,1)').run(allStudents[0], parentId);
db.prepare('INSERT INTO student_parents(student_id, parent_id, is_primary) VALUES(?,?,1)').run(allStudents[16], parentId);
for (let i = 1; i < allStudents.length; i += 2) {
  const pu = mkUser(`parent${i}@jeel.demo`, `ولي أمر ${BOYS[i % BOYS.length].split(' ')[0]} ${pick(['حسن', 'مصطفى', 'سعيد', 'شاكر'])}`, 'parent', null, b1, monthOffset(-5));
  const p = db.prepare('INSERT INTO parents(user_id, relation) VALUES(?,?)').run(pu, pick(['والد', 'والدة'])).lastInsertRowid;
  db.prepare('INSERT INTO student_parents(student_id, parent_id, is_primary) VALUES(?,?,1)').run(allStudents[i], p);
}

// ---------- halaqat ----------
const HALAQAT = [
  ['H-101', 'حلقة الفاتح', teachers[0], 0, 'memorization', '[0,2,4]'],
  ['H-102', 'حلقة النور', teachers[1], 0, 'tajweed', '[1,3,5]'],
  ['H-103', 'حلقة البركة', teachers[2], 0, 'memorization', '[0,2,4]'],
  ['H-104', 'حلقة التقوى', teachers[3], 0, 'review', '[6,1,3]'],
  ['H-201', 'حلقة الجونة الأولى', teachers[4], 1, 'memorization', '[0,2,4]'],
  ['H-202', 'حلقة الجونة الثانية', teachers[5], 1, 'memorization', '[1,3,6]'],
];
const halaqat = [];
for (const [code, name, t, b, type, days] of HALAQAT) {
  const h = db.prepare('INSERT INTO halaqat(code, name, branch_id, teacher_id, level_id, type, capacity, meeting_days, start_time, end_time, status, plan_summary, created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(code, name, b === 0 ? b1 : b2, t, levelIds[halaqat.length % 5], type, ri(12, 16), days, '16:00', '17:30', 'active', 'خطة حفظ جزء كل شهر مع مراجعة مستمرة', stamp(monthOffset(-8))).lastInsertRowid;
  halaqat.push(h);
}
// assign students: first 3 halaqat take students 0..11 (branch1), 4,5 take 12..27
allStudents.forEach((sid, i) => {
  const h = i < 6 ? halaqat[0] : i < 12 ? halaqat[1] : i < 18 ? halaqat[2] : i < 22 ? halaqat[3] : i < 25 ? halaqat[4] : halaqat[5];
  db.prepare('INSERT INTO halaqa_students(halaqa_id, student_id, status, joined_at) VALUES(?,?,?,?)').run(h, sid, 'active', stamp(monthOffset(-7)));
});

// ---------- classes + attendance (past 5 weeks) ----------
const insClass = db.prepare('INSERT INTO classes(halaqa_id, teacher_id, branch_id, title, class_type, session_date, start_time, end_time, status, report, created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)');
const insAtt = db.prepare('INSERT INTO class_attendance(class_id, student_id, status, recorded_by, recorded_at) VALUES(?,?,?,?,?)');
const halaqaRows = db.prepare('SELECT * FROM halaqat').all();
for (const h of halaqaRows) {
  const days = JSON.parse(h.meeting_days);
  const students = db.prepare("SELECT student_id FROM halaqa_students WHERE halaqa_id = ? AND status = 'active'").all(h.id).map(r => r.student_id);
  const teacher = db.prepare('SELECT user_id FROM teachers WHERE id = ?').get(h.teacher_id);
  for (let d = -35; d <= 14; d++) {
    const date = addDays(today, d);
    const dow = new Date(date + 'T00:00:00Z').getUTCDay();
    if (!days.includes(dow)) continue;
    const isPast = d < 0;
    const status = isPast ? (rnd() < 0.06 ? 'cancelled' : 'completed') : 'scheduled';
    const type = pick(['memorization', 'memorization', 'review', 'tajweed', 'recitation']);
    const cls = insClass.run(h.id, h.teacher_id, h.branch_id, `${h.name} — ${type === 'memorization' ? 'حفظ' : type === 'review' ? 'مراجعة' : type === 'tajweed' ? 'تجويد' : 'تلاوة'}`,
      type, date, h.start_time, h.end_time, status, isPast && status === 'completed' && rnd() < 0.85 ? 'تم إنجاز الخطة المقررة للحصة وتم تقييم طلاب الحلقة.' : null, adminU).lastInsertRowid;
    if (isPast && status === 'completed') {
      for (const sid of students) {
        const st = rnd() < 0.12 ? 'absent' : rnd() < 0.08 ? 'late' : rnd() < 0.04 ? 'excused' : 'present';
        insAtt.run(cls, sid, st, teacher?.user_id ?? adminU, stamp(date));
      }
    }
  }
}

// ---------- memorization plans + progress + revisions ----------
const planSurahs = [[67, 30], [78, 40], [36, 83], [55, 78], [56, 96], [26, 227]];
allStudents.forEach((sid, i) => {
  const [sur, ayahs] = planSurahs[i % planSurahs.length];
  const started = addDays(today, -ri(10, 60));
  const pct = ri(15, 95);
  db.prepare('INSERT INTO memorization_plans(student_id, created_by, surah, from_ayah, to_ayah, start_date, target_date, status, progress_percent, notes) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run(sid, teachers[i % 6], sur, 1, ayahs, started, addDays(started, ri(20, 45)), pct >= 100 ? 'completed' : 'in_progress', pct, 'خطة حفظ تجريبية');
  for (let k = 0; k < 3; k++) {
    db.prepare('INSERT INTO memorization_progress(student_id, teacher_id, surah, ayah_from, ayah_to, entry_type, progress_percent, entry_date, notes) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(sid, teachers[i % 6], sur, ri(1, ayahs), ri(1, ayahs), k === 2 ? 'review' : 'new', ri(10, 90), addDays(today, -ri(3, 40)), null);
  }
  db.prepare('INSERT INTO revision_records(student_id, teacher_id, surah, juz, hizb, last_date, result_score, mastery, notes) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(sid, teachers[i % 6], sur, 30, ri(1, 2), addDays(today, -ri(1, 30)), ri(60, 100), ri(3, 5), 'مراجعة مجزوءة أسبوعية');
});

// ---------- assessments ----------
const CRITERIA = ['مستوى حفظ القرآن', 'دقة الحفظ', 'مستوى المراجعة', 'أحكام التجويد', 'مخارج الحروف', 'الطلاقة في التلاوة', 'الالتزام بالحضور', 'إنجاز الواجبات', 'الانضباط والالتزام بالخطة'];
const criteriaIds = CRITERIA.map((name, i) => db.prepare('INSERT INTO assessment_criteria(name, order_index) VALUES(?,?)').run(name, i + 1).lastInsertRowid);
const insPA = db.prepare('INSERT INTO periodic_assessments(student_id, teacher_id, period_type, period_start, period_end, overall_score, strengths, weaknesses, recommendations, next_goals, status, reviewed_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
const insAR = db.prepare('INSERT INTO assessment_results(assessment_id, criteria_id, score) VALUES(?,?,?)');
allStudents.forEach((sid, i) => {
  const tUser = db.prepare('SELECT user_id FROM teachers WHERE id = ?').get(teachers[i % 6]);
  for (const [type, startOff, endOff] of [['monthly', -60, -30], ['monthly', -30, 0], ['weekly', -10, -3]]) {
    const scores = criteriaIds.map(() => ri(3, 5));
    const overall = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 20);
    const pa = insPA.run(sid, teachers[i % 6], type, addDays(today, startOff), addDays(today, endOff), overall,
      pick(['حفظ متين وثبات في التلاوة', 'تحسن واضح في التجويد', 'انضباط في جدول المراجعة']),
      pick(['التردد في بعض الآيات', 'بطء في الالتقاء بالخطة', 'أخطاء متكررة في مخارج الحروف']),
      pick(['زيادة عدد مرات المراجعة الأسبوعية', 'التركيز على أحكام النون الساكنة', 'تسميع جزئي يومي']),
      'إتمام الجزء الحالي خلال الشهر القادم', 'reviewed', supU).lastInsertRowid;
    scores.forEach((sc, ci) => insAR.run(pa, criteriaIds[ci], sc));
    db.prepare('INSERT INTO student_performance_history(student_id, assessment_id, overall_score, recorded_at) VALUES(?,?,?,?)').run(sid, pa, overall, stamp(addDays(today, endOff)));
  }
});

// ---------- exams ----------
allStudents.forEach((sid, i) => {
  const h = db.prepare('SELECT halaqa_id FROM halaqa_students WHERE student_id = ?').get(sid);
  for (const [type, off, done] of [['monthly', -25, 1], ['periodic', -10, 1], ['memorization', 5, 0]]) {
    const ex = db.prepare('INSERT INTO exams(title, type, scope, student_id, halaqa_id, teacher_id, exam_date, max_score, status, created_by) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run(`اختبار ${type === 'monthly' ? 'شهري' : type === 'periodic' ? 'دوري' : 'حفظ'} — ${i % 2 ? 'تسميع مباشر' : 'تلاوة وتجويد'}`, type, 'student', sid, h?.halaqa_id ?? null, teachers[i % 6], addDays(today, off), 100, done ? 'graded' : 'scheduled', teachers[i % 6]).lastInsertRowid;
    if (done) db.prepare('INSERT INTO exam_results(exam_id, student_id, score, notes, recorded_by, recorded_at) VALUES(?,?,?,?,?,?)')
      .run(ex, sid, ri(55, 98), pick(['أداء جيد مع أخطاء بسيطة في التجويد', 'حفظ متقن بارك الله فيه', 'يحتاج إعادة على الجزء الأخير']), teachers[i % 6], stamp(addDays(today, off + 1)));
  }
});

// ---------- assignments ----------
for (let i = 0; i < 8; i++) {
  const h = halaqat[i % halaqat.length];
  const a = db.prepare('INSERT INTO assignments(title, description, teacher_id, halaqa_id, due_date, status, created_at) VALUES(?,?,?,?,?,?,?)')
    .run(pick(['حفظ ورد جديد من سورة الملك', 'كتابة أحكام النون الساكنة', 'مراجعة جزء عم كامل', 'تسميع الآيات 1-20 من سورة يس']),
      'يرجى الالتزام بالتعليمات المرفقة وتسجيل التسميع قبل الموعد.', teachers[i % 6], h, addDays(today, pick([-8, -4, 2, 5, 9])), 'active', stamp(addDays(today, -ri(5, 30)))).lastInsertRowid;
  const students = db.prepare("SELECT student_id FROM halaqa_students WHERE halaqa_id = ? AND status='active'").all(h);
  for (const st of students.slice(0, ri(3, 6))) {
    db.prepare('INSERT INTO assignment_targets(assignment_id, student_id) VALUES(?,?)').run(a, st.student_id);
    if (st.student_id % 3 === 0) {
      db.prepare('INSERT INTO assignment_submissions(assignment_id, student_id, content, submitted_at, status, score, feedback, graded_by, graded_at) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(a, st.student_id, 'تم إنجاز الواجب المطلوب وفق الخطة.', stamp(addDays(today, -ri(1, 6))), ri(0, 1) ? 'graded' : 'submitted', ri(60, 100), 'عمل جيد، واصل التميز.', teachers[i % 6], stamp(addDays(today, -ri(0, 3))));
    }
  }
}

// ---------- learning materials ----------
const MATERIALS = [
  ['مقدمة في أحكام النون الساكنة والتنوين', 'tajweed', 'دعم التجويد'],
  ['كيف تحفظ صفحة في 20 دقيقة؟', 'guide', 'طرق الحفظ'],
  ['شرح حروف المد وأنواعها', 'lesson', 'التجويد'],
  ['تلاوة نموذجية — سورة البقرة (الجزء الأول)', 'audio', 'نماذج تلاوة'],
  ['جدول المراجعة الأسبوعية المقترح', 'pdf', 'خطط'],
  ['مدرسة الناشئة: آداب تلاوة القرآن', 'video', 'آداب'],
];
for (const [title, type, cat] of MATERIALS) {
  db.prepare('INSERT INTO learning_materials(title, type, category, visibility, description, created_by) VALUES(?,?,?,?,?,?)')
    .run(title, type, cat, 'all', 'محتوى تعليمي تجريبي متاح لجميع الطلاب.', admU);
}

// ---------- finance ----------
const PLANS = [['اشتراك شهري', 'monthly', 350], ['اشتراك ربع سنوي', 'quarterly', 950], ['اشتراك سنوي', 'yearly', 3400], ['باقة ناشئة الخاصة', 'monthly', 280]];
const planIds = PLANS.map(([n, p, price]) => db.prepare('INSERT INTO subscription_plans(name, period, price, currency, description, status) VALUES(?,?,?,?,?,?)').run(n, p, price, 'EGP', 'باقة تعليمية تجريبية', 'active').lastInsertRowid);
let invCounter = 10001, rcpCounter = 60001;
allStudents.forEach((sid, i) => {
  const planIdx = i % planIds.length;
  const start = monthOffset(-ri(1, 6));
  const per = PLANS[planIdx][1];
  const endMap = { monthly: 1, quarterly: 3, semiannual: 6, yearly: 12, custom: 1 };
  const end = addDays(start, (endMap[per] || 1) * 30);
  const sub = db.prepare('INSERT INTO subscriptions(student_id, plan_id, branch_id, start_date, end_date, amount, status, payment_status, created_by) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(sid, planIds[planIdx], i < 22 ? b1 : b2, start, end, PLANS[planIdx][2], end < today ? 'expired' : 'active', pick(['paid', 'paid', 'partial', 'unpaid']), accU).lastInsertRowid;
  // invoices + payments across months (for reports)
  for (let m = -6; m <= 0; m++) {
    const issue = monthOffset(m);
    const total = PLANS[planIdx][2] + (rnd() < 0.2 ? 50 : 0);
    const stat = m < 0 ? pick(['paid', 'paid', 'paid', 'partial']) : pick(['unpaid', 'paid', 'partial']);
    const inv = db.prepare('INSERT INTO invoices(invoice_number, student_id, subscription_id, amount, discount, total, currency, status, due_date, issue_date, created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
      .run(`INV-2026-${String(invCounter++).padStart(5, '0')}`, sid, sub, total, 0, total, 'EGP', stat, addDays(issue, 10), issue, accU).lastInsertRowid;
    db.prepare('INSERT INTO invoice_items(invoice_id, description, amount) VALUES(?,?,?)').run(inv, 'رسوم الاشتراك التعليمي', total);
    if (stat === 'paid') db.prepare('INSERT INTO payments(receipt_number, invoice_id, student_id, subscription_id, amount, method, paid_at, currency, received_by) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(`RCP-${String(rcpCounter++)}`, inv, sid, sub, total, pick(['cash', 'bank', 'wallet']), stamp(addDays(issue, ri(1, 9))), 'EGP', accU);
    else if (stat === 'partial') db.prepare('INSERT INTO payments(receipt_number, invoice_id, student_id, subscription_id, amount, method, paid_at, currency, received_by) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(`RCP-${String(rcpCounter++)}`, inv, sid, sub, Math.round(total / 2), pick(['cash', 'bank']), stamp(addDays(issue, ri(1, 9))), 'EGP', accU);
  }
});
for (let i = 0; i < 24; i++) {
  const [cat, amount] = pick([['salaries', ri(3000, 6000)], ['admin', ri(300, 1200)], ['tech', ri(200, 900)], ['marketing', ri(500, 2500)], ['other', ri(100, 700)]]);
  db.prepare('INSERT INTO expenses(description, category, amount, branch_id, spent_at, recorded_by) VALUES(?,?,?,?,?,?)')
    .run(pick(['راتب معلم', 'مصروفات إدارية', 'اشتراك تقني', 'حملة تسويقية', 'مصروفات متنوعة']), cat, amount, rnd() < 0.7 ? b1 : b2, monthOffset(-ri(0, 6)), accU);
}
teachers.forEach((t) => {
  db.prepare('INSERT INTO teacher_payments(teacher_id, period_label, amount, type, status, paid_at, recorded_by) VALUES(?,?,?,?,?,?,?)')
    .run(t, 'نوفمبر 2026', ri(3000, 6000), 'salary', pick(['paid', 'due']), pick([stamp(monthOffset(-1)), null]), accU);
});

// ---------- certificates ----------
const TEMPLATES = [
  ['قالب شهادة الحفظ', 'surah_complete', 'شهادة إتمام حفظ سورة', 'تشهد مؤسسة جيل القرآن بأن الطالب/ة {student} قد أتم حفظ {achievement} كاملًا وبما يُثبت المزكى.', 'عبد الله الشريف', 'المشرف الأكاديمي'],
  ['قالب شهادة التميز', 'excellence', 'شهادة تميز وتفوق', 'تشهد مؤسسة جيل القرآن بأن الطالب/ة {student} قد حقق تفوقًا في {achievement}.' , 'أحمد بن محمد الهلالي', 'المدير العام'],
  ['قالب شهادة الجزء', 'juz_complete', 'شهادة إتمام حفظ جزء', 'تشهد مؤسسة جيل القرآن بأن الطالب/ة {student} قد أتم حفظ {achievement} كاملًا متصلًا.', 'عبد الله الشريف', 'المشرف الأكاديمي'],
];
const tmplIds = TEMPLATES.map(([name, type, title, body, sig, role]) => db.prepare('INSERT INTO certificate_templates(name, cert_type, title_ar, body_template, signature_name, signature_role, active) VALUES(?,?,?,?,?,?,1)').run(name, type, title, body, sig, role).lastInsertRowid);
const REQS = [
  ['surah_complete', '{"min_assessment":60}', 1], ['juz_complete', '{"min_assessment":70}', 1], ['multi_juz', '{"min_assessment":75}', 1],
  ['full_quran', '{"min_assessment":85}', 1], ['tajweed_course', '{"min_assessment":65}', 1], ['program', '{}', 1], ['excellence', '{"min_assessment":90}', 1], ['level_complete', '{}', 1],
];
for (const [t, cfg, req] of REQS) db.prepare('INSERT INTO certificate_requirements(cert_type, condition_type, threshold_json, required) VALUES(?,?,?,?)').run(t, 'min_assessment', cfg, req);
for (const t of ['surah_complete', 'juz_complete', 'full_quran']) db.prepare('INSERT INTO certificate_requirements(cert_type, condition_type, threshold_json, required) VALUES(?,?,?,?)').run(t, 'teacher_nomination', '{}', 1);
for (const t of ['full_quran', 'multi_juz']) db.prepare('INSERT INTO certificate_requirements(cert_type, condition_type, threshold_json, required) VALUES(?,?,?,?)').run(t, 'supervisor_approval', '{}', 1);

// two issued + one pending request
allStudents.slice(0, 2).forEach((sid, i) => {
  const s = db.prepare('SELECT u.name FROM students st JOIN users u ON u.id = st.user_id WHERE st.id = ?').get(sid);
  db.prepare('INSERT INTO certificates(certificate_number, code, student_id, cert_type, template_id, title, achievement_summary, issued_at, issued_by, approved_by, status) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
    .run(`JQ-CERT-${String(100 + i)}`, `JQ${(Math.floor(rnd() * 90000) + 10000)}${sid}`, sid, i === 0 ? 'surah_complete' : 'juz_complete', tmplIds[i],
      i === 0 ? 'شهادة إتمام حفظ سورة' : 'شهادة إتمام حفظ جزء',
      i === 0 ? 'سورة الملك — 30 آية' : 'الجزء الثلاثون (جزء عمّ)',
      stamp(addDays(today, -ri(10, 40))), adminU, supU, 'issued');
  db.prepare('INSERT INTO certificate_requests(student_id, cert_type, template_id, requested_by, reason, status, decided_by, decided_at, decision_note) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(sid, i === 0 ? 'surah_complete' : 'juz_complete', tmplIds[i], db.prepare('SELECT user_id FROM teachers WHERE id=?').get(teachers[i % 6]).user_id,
      'أتم الطالب الخطة المقررة واجتاز الاختبار بنجاح.', 'approved', supU, stamp(addDays(today, -ri(5, 20))), 'تم الاطلاع على نتيجة الاختبار وأصدر الاعتماد.');
});
{
  const sid = allStudents[3];
  db.prepare('INSERT INTO certificate_requests(student_id, cert_type, template_id, requested_by, reason, status) VALUES(?,?,?,?,?,?)')
    .run(sid, 'excellence', tmplIds[1], db.prepare('SELECT user_id FROM teachers WHERE id=?').get(teachers[3]).user_id, 'نالت الطالبة أعلى تقييم دوري في الحلقة.', 'pending');
}

// ---------- enrollment applications ----------
const APPS = ['معتصم عبد الغني', 'جميل عصام', 'ملك يوسف', 'لمار صلاح', 'كريم وليد'];
for (const name of APPS) {
  db.prepare('INSERT INTO enrollment_applications(applicant_name, gender, birth_date, parent_name, parent_phone, parent_email, level_id, program, branch_id, preferred_times, notes, status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(name, rnd() < 0.5 ? 'male' : 'female', `${ri(2010, 2017)}-0${ri(1, 9)}-1${ri(0, 9)}`, `ولي أمر ${name.split(' ')[0]}`, `+20 1${ri(0, 2)}${ri(10000000, 99999999)}`, 'parent@example.com', pick(levelIds), 'برنامج حفظ القرآن', rnd() < 0.7 ? b1 : b2, pick(['العصر 16:00', 'بعد المغرب 19:00', 'الصباح 10:00']), 'بيانات تجريبية لطلب تسجيل', pick(['new', 'new', 'in_review', 'accepted']));
}

// ---------- audio records (demo placeholders without real files) ----------
allStudents.slice(0, 4).forEach((sid, i) => {
  db.prepare('INSERT INTO quran_submissions(student_id, halaqa_id, teacher_id, surah, from_ayah, to_ayah, submitted_at, status) VALUES(?,?,?,?,?,?,?,?)')
    .run(sid, halaqat[i % halaqat.length], teachers[i % 6], pick([67, 78, 36, 55]), 1, ri(5, 20), stamp(addDays(today, -ri(1, 5))), 'pending');
  db.prepare('INSERT INTO audio_records(submission_id, student_id, teacher_id, halaqa_id, surah, from_ayah, to_ayah, file_id, duration_seconds, source, status, mistakes, notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(null, sid, teachers[i % 6], halaqat[i % halaqat.length], pick([67, 78, 36]), 1, ri(5, 15), null, ri(40, 180), 'recorded', i % 2 ? 'new' : 'reviewed', i % 2 ? null : 'خطأ في مد "قُل هو الله أحد"', 'بيانات تجريبية بدون ملف صوتي — سجّل تسميعًا حقيقيًا من واجهة الطالب');
});

// ---------- notifications ----------
db.prepare('INSERT INTO notifications(user_id, type, title, body, link) VALUES(?,?,?,?,?)').run(adminU, 'system', 'أهلًا بك في جيل القرآن', 'هذا نظام تجريبي يحتوي على بيانات وهمية للاختبار.', '/admin');
db.prepare('INSERT INTO notifications(user_id, type, title, body, link) VALUES(?,?,?,?,?)').run(adminU, 'alert', 'تنبيهات تحتاج إلى تدخل', 'راجع مركز التنبيهات الذكية للتعرف على الحالات.', '/admin/alerts');
studentUsers.slice(0, 6).forEach((s) => db.prepare('INSERT INTO notifications(user_id, type, title, body, link) VALUES(?,?,?,?,?)').run(s.u, 'schedule', 'تذكير بحصتك القادمة', 'لديك حصة حفظ هذا الأسبوع — راجع جدولك.', '/student/schedule'));

// ---------- audit seed ----------
db.prepare('INSERT INTO audit_logs(user_id, user_role, action, entity_type, entity_id, details) VALUES(?,?,?,?,?,?)')
  .run(adminU, 'super_admin', 'seed.create_demo_data', 'system', '0', 'تم إنشاء البيانات التجريبية الأولية');

console.log(`تم إنشاء البيانات التجريبية بنجاح — كلمة مرور كل الحسابات التجريبية: ${DEMO_PASSWORD}`);
db.close();
