// طبقة الموارد المركزية: CRUD موحّد مع صلاحيات ونطاق فرع لكل مورد
import { query, get, run, setting } from '@/lib/db';
import { can, type Perm, type Role } from '@/lib/rbac';
import { audit, notify } from '@/lib/audit';
import { today, addDays } from '@/lib/utils';
import type { SessionUser } from '@/lib/auth';

type Ctx = { user: SessionUser; url?: URL; body?: Record<string, unknown> };
type Resource = {
  view: Perm; manage: Perm;
  list: (ctx: Ctx) => { rows: Record<string, unknown>[]; total?: number };
  create?: (ctx: Ctx) => Promise<number> | number;
  update?: (ctx: Ctx, id: number) => Promise<void> | void;
  remove?: (ctx: Ctx, id: number) => Promise<void> | void;
};

const S = (v: unknown, max = 300) => (v == null ? '' : String(v).slice(0, max).trim());
const N = (v: unknown, fb = 0) => { const n = Number(v); return isFinite(n) ? n : fb; };
const DATE = (v: unknown, fb?: string) => /^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? String(v).slice(0, 10) : (fb ?? null);
const staff = (u: SessionUser) => ['super_admin', 'admin', 'supervisor', 'accountant', 'branch_manager'].includes(u.role);
function branchFilter(u: SessionUser, col = 'branch_id'): string {
  if (u.role === 'branch_manager' && u.branch_id) return ` AND ${col} = ${u.branch_id}`;
  return '';
}

export const RESOURCES: Record<string, Resource> = {
  /* ================= المعلمون ================= */
  teachers: {
    view: 'teachers.view', manage: 'teachers.manage',
    list: ({ user, url }) => {
      const q = `%${url?.searchParams.get('q') ?? ''}%`;
      const branch = url?.searchParams.get('branch');
      let where = `WHERE u.status != 'x' ${branchFilter(user, 't.branch_id')}`;
      if (branch && branch !== 'all') where += ` AND t.branch_id = ${N(branch)}`;
      const rows = query(
        `SELECT t.*, u.name, u.email, u.phone, u.status as user_status, b.name as branch_name,
          (SELECT COUNT(*) FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE h.teacher_id = t.id AND hs.status='active') as student_count,
          (SELECT COUNT(*) FROM halaqat h WHERE h.teacher_id = t.id AND h.status='active') as halaqa_count
         FROM teachers t JOIN users u ON u.id = t.user_id LEFT JOIN branches b ON b.id = t.branch_id
         ${where} AND (u.name LIKE ? OR t.teacher_number LIKE ? OR t.specialty LIKE ?) ORDER BY t.id DESC`, [q, q, q]);
      return { rows };
    },
    create: ({ body }) => {
      const email = S(body?.email).toLowerCase();
      if (!email || !S(body?.name)) throw new Error('الاسم والبريد الإلكتروني مطلوبان');
      const exists = get('SELECT id FROM users WHERE email = ?', [email]);
      if (exists) throw new Error('البريد الإلكتروني مستخدم بالفعل');
      const { hashPassword } = require('@/lib/auth');
      const num = `T-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
      const uid = run('INSERT INTO users(email, password_hash, name, role, phone, branch_id, status) VALUES(?,?,?,?,?,?,?)',
        [email, hashPassword(S(body?.password) || 'Jeel@2026'), S(body?.name), 'teacher', S(body?.phone, 20) || null, N(body?.branch_id) || null, 'active']).lastInsertRowid;
      const tid = run('INSERT INTO teachers(user_id, teacher_number, branch_id, specialty, qualification, bio, join_date, status, salary_amount, notes) VALUES(?,?,?,?,?,?,?,?,?,?)',
        [uid, num, N(body?.branch_id) || null, S(body?.specialty), S(body?.qualification), S(body?.bio), DATE(body?.join_date, today()), 'active', N(body?.salary_amount), S(body?.notes)]).lastInsertRowid;
      audit({ id: uid, role: 'teacher' }, 'teacher.create', 'teacher', tid, { email });
      return tid;
    },
    update: ({ user, body }, id) => {
      const t = get<{ user_id: number }>('SELECT user_id FROM teachers WHERE id = ?', [id]);
      if (!t) throw new Error('المعلم غير موجود');
      const sets: string[] = [], params: unknown[] = [];
      for (const [col, key] of [['specialty', 'specialty'], ['qualification', 'qualification'], ['bio', 'bio'], ['branch_id', 'branch_id'], ['status', 'status'], ['salary_amount', 'salary_amount'], ['notes', 'notes']] as const) {
        if (body?.[key] !== undefined) { sets.push(`${col} = ?`); params.push(key === 'branch_id' || key === 'salary_amount' ? N(body[key]) || null : S(body[key])); }
      }
      if (sets.length) { run(`UPDATE teachers SET ${sets.join(', ')} WHERE id = ?`, [...params, id]); }
      if (body?.name !== undefined || body?.phone !== undefined || body?.status !== undefined) {
        const us: string[] = [], up: unknown[] = [];
        if (body.name !== undefined) { us.push('name = ?'); up.push(S(body.name)); }
        if (body.phone !== undefined) { us.push('phone = ?'); up.push(S(body.phone, 20)); }
        if (body.status !== undefined) { us.push('status = ?'); up.push(S(body.status)); }
        run(`UPDATE users SET ${us.join(', ')} WHERE id = ?`, [...up, t.user_id]);
        audit(user, 'teacher.update', 'teacher', id, { fields: us });
      }
    },
    remove: (_c, id) => { run(`UPDATE users SET status = 'suspended' WHERE id = (SELECT user_id FROM teachers WHERE id = ?)`, [id]); run(`UPDATE teachers SET status = 'suspended' WHERE id = ?`, [id]); },
  },

  /* ================= الحلقات ================= */
  halaqat: {
    view: 'halaqat.view', manage: 'halaqat.manage',
    list: ({ user, url }) => {
      const q = `%${url?.searchParams.get('q') ?? ''}%`;
      let where = `WHERE 1=1 ${branchFilter(user, 'h.branch_id')}`;
      const status = url?.searchParams.get('status');
      if (status && status !== 'all') where += ` AND h.status = '${S(status, 20)}'`;
      if (user.role === 'teacher') where += ` AND h.teacher_id = (SELECT id FROM teachers WHERE user_id = ${user.id})`;
      const rows = query(
        `SELECT h.*, b.name as branch_name, u.name as teacher_name, l.name as level_name,
          (SELECT COUNT(*) FROM halaqa_students hs WHERE hs.halaqa_id = h.id AND hs.status='active') as student_count
         FROM halaqat h LEFT JOIN branches b ON b.id = h.branch_id
         LEFT JOIN teachers t ON t.id = h.teacher_id LEFT JOIN users u ON u.id = t.user_id
         LEFT JOIN levels l ON l.id = h.level_id ${where} AND h.name LIKE ? ORDER BY h.id DESC`, [q]);
      return { rows };
    },
    create: ({ body }) => {
      if (!S(body?.name)) throw new Error('اسم الحلقة مطلوب');
      const code = S(body?.code) || `H-${String(Date.now()).slice(-6)}`;
      const dup = get('SELECT id FROM halaqat WHERE code = ?', [code]);
      if (dup) throw new Error('رمز الحلقة مستخدم بالفعل');
      const id = run('INSERT INTO halaqat(code, name, branch_id, teacher_id, level_id, type, capacity, meeting_days, start_time, end_time, status, plan_summary) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
        [code, S(body?.name), N(body?.branch_id) || null, N(body?.teacher_id) || null, N(body?.level_id) || null, S(body?.type) || 'memorization',
         N(body?.capacity) || 15, S(body?.meeting_days) || '[6]', S(body?.start_time) || '16:00', S(body?.end_time) || '17:30', 'active', S(body?.plan_summary)]).lastInsertRowid;
      if (body?.teacher_id) {
        const t = get<{ user_id: number }>('SELECT user_id FROM teachers WHERE id = ?', [N(body.teacher_id)]);
        if (t) notify([t.user_id], 'halaqa', `تم إسناد حلقة «${S(body.name)}» إليك`, 'راجع حلقاتك وطلابها من لوحة المعلم.', '/teacher/classes', 'halaqa', id);
      }
      return id;
    },
    update: ({ user, body }, id) => {
      const h = get('SELECT id, name, teacher_id FROM halaqat WHERE id = ?', [id]);
      if (!h) throw new Error('الحلقة غير موجودة');
      const fields: Record<string, unknown> = {};
      for (const key of ['name', 'type', 'meeting_days', 'start_time', 'end_time', 'plan_summary', 'status', 'code']) if (body?.[key] !== undefined) fields[key] = S(body[key]);
      for (const key of ['branch_id', 'teacher_id', 'level_id', 'capacity']) if (body?.[key] !== undefined) fields[key] = N(body[key]) || null;
      const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', ');
      if (sets) run(`UPDATE halaqat SET ${sets} WHERE id = ?`, [...Object.values(fields), id]);
      if (fields.teacher_id !== undefined && fields.teacher_id) {
        const t = get<{ user_id: number }>('SELECT user_id FROM teachers WHERE id = ?', [fields.teacher_id]);
        if (t) notify([t.user_id], 'halaqa', `تحديث في إسناد حلقة «${S(h.name)}»`, 'راجع حلقاتك من لوحة المعلم.', '/teacher/classes', 'halaqa', id);
      }
    },
    remove: (_c, id) => { run(`UPDATE halaqat SET status = 'archived' WHERE id = ?`, [id]); },
  },

  /* ================= الفروع ================= */
  branches: {
    view: 'branches.view', manage: 'branches.manage',
    list: () => ({ rows: query(
      `SELECT b.*, u.name as manager_name,
        (SELECT COUNT(*) FROM students s WHERE s.branch_id = b.id AND s.status='active') as students_count,
        (SELECT COUNT(*) FROM teachers t WHERE t.branch_id = b.id AND t.status='active') as teachers_count,
        (SELECT COUNT(*) FROM halaqat h WHERE h.branch_id = b.id AND h.status='active') as halaqat_count
       FROM branches b LEFT JOIN users u ON u.id = b.manager_user_id ORDER BY b.id`) }),
    create: ({ body, user }) => {
      if (!S(body?.name)) throw new Error('اسم الفرع مطلوب');
      const id = run('INSERT INTO branches(code, name, address, phone, email, status) VALUES(?,?,?,?,?,?)',
        [S(body?.code) || `JQ-${String(Date.now()).slice(-4)}`, S(body?.name), S(body?.address), S(body?.phone, 20), S(body?.email), 'active']).lastInsertRowid;
      audit(user, 'branch.create', 'branch', id, { name: body?.name });
      return id;
    },
    update: ({ user, body }, id) => {
      const fields: Record<string, unknown> = {};
      for (const key of ['name', 'address', 'phone', 'email', 'status', 'code']) if (body?.[key] !== undefined) fields[key] = S(body[key]);
      if (body?.manager_user_id !== undefined) fields.manager_user_id = N(body.manager_user_id) || null;
      const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', ');
      if (sets) run(`UPDATE branches SET ${sets} WHERE id = ?`, [...Object.values(fields), id]);
      audit(user, 'branch.update', 'branch', id, fields);
    },
    remove: ({ user }, id) => {
      const used = get('SELECT id FROM students WHERE branch_id = ? LIMIT 1', [id]);
      if (used) throw new Error('لا يمكن إيقاف فرع به طلاب نشطون — انقل الطلاب أولًا');
      run(`UPDATE branches SET status = 'inactive' WHERE id = ?`, [id]);
      audit(user, 'branch.deactivate', 'branch', id);
    },
  },

  /* ================= المستويات والبرامج ================= */
  levels: {
    view: 'halaqat.view', manage: 'halaqat.manage',
    list: () => ({ rows: query('SELECT l.*, (SELECT COUNT(*) FROM students s WHERE s.level_id = l.id) as students_count FROM levels l ORDER BY l.order_index') }),
    create: ({ body }) => run('INSERT INTO levels(name, program_id, order_index, description) VALUES(?,?,?,?)',
      [S(body?.name), N(body?.program_id) || null, N(body?.order_index), S(body?.description)]).lastInsertRowid,
    update: ({ body }, id) => {
      const fields: Record<string, unknown> = {};
      for (const key of ['name', 'description', 'status']) if (body?.[key] !== undefined) fields[key] = S(body[key]);
      for (const key of ['program_id', 'order_index']) if (body?.[key] !== undefined) fields[key] = N(body[key]) || null;
      const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', ');
      if (sets) run(`UPDATE levels SET ${sets} WHERE id = ?`, [...Object.values(fields), id]);
    },
    remove: (_c, id) => { const used = get('SELECT id FROM students WHERE level_id = ? LIMIT 1', [id]); if (used) throw new Error('المستوى مستخدم — لا يمكن حذفه'); run('DELETE FROM levels WHERE id = ?', [id]); },
  },
  programs: {
    view: 'halaqat.view', manage: 'halaqat.manage',
    list: () => ({ rows: query('SELECT * FROM educational_programs ORDER BY id') }),
    create: ({ body }) => run('INSERT INTO educational_programs(name, description) VALUES(?,?)', [S(body?.name), S(body?.description)]).lastInsertRowid,
    update: ({ body }, id) => {
      run('UPDATE educational_programs SET name = COALESCE(?, name), description = COALESCE(?, description), status = COALESCE(?, status) WHERE id = ?',
        [body?.name ? S(body.name) : null, body?.description !== undefined ? S(body.description) : null, body?.status ? S(body.status) : null, id]);
    },
    remove: (_c, id) => { run("UPDATE educational_programs SET status = 'inactive' WHERE id = ?", [id]); },
  },

  /* ================= خطط الحفظ ================= */
  memorization_plans: {
    view: 'memorization.view', manage: 'memorization.manage',
    list: ({ user, url }) => {
      let where = 'WHERE 1=1';
      const params: unknown[] = [];
      if (user.role === 'teacher') { where += ' AND mp.created_by = ? OR mp.student_id IN (SELECT hs.student_id FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE h.teacher_id = ?)'; params.push((get('SELECT id FROM teachers WHERE user_id = ?', [user.id]) as { id: number } | undefined)?.id, (get('SELECT id FROM teachers WHERE user_id = ?', [user.id]) as { id: number } | undefined)?.id); }
      else if (user.role === 'student') { where += ' AND mp.student_id = ?'; params.push(user.student_id); }
      const student = url?.searchParams.get('student');
      if (student) { where += ' AND mp.student_id = ?'; params.push(N(student)); }
      const rows = query(
        `SELECT mp.*, u.name as student_name FROM memorization_plans mp
         JOIN students s ON s.id = mp.student_id JOIN users u ON u.id = s.user_id ${where} ORDER BY mp.id DESC`, params as unknown[]);
      return { rows };
    },
    create: ({ body, user }) => {
      const studentId = N(body?.student_id);
      if (!studentId) throw new Error('يجب تحديد الطالب');
      if (user.role === 'teacher' && !canEditStudent(user, studentId)) throw new Error('الطالب ليس ضمن طلابك');
      const id = run('INSERT INTO memorization_plans(student_id, created_by, surah, from_ayah, to_ayah, start_date, target_date, status, progress_percent, notes) VALUES(?,?,?,?,?,?,?,?,?,?)',
        [studentId, user.id, N(body?.surah) || 1, N(body?.from_ayah) || 1, N(body?.to_ayah) || 1, DATE(body?.start_date, today())!, DATE(body?.target_date), S(body?.status) || 'in_progress', N(body?.progress_percent), S(body?.notes)]).lastInsertRowid;
      const st = get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [studentId]);
      if (st) notify([st.user_id], 'plan', 'خطة حفظ جديدة', 'أنشأ معلمك خطة حفظ جديدة — راجعها من صفحة تقدمي.', '/student/progress', 'memorization_plan', id);
      return id;
    },
    update: ({ body, user }, id) => {
      const p = get<{ student_id: number }>('SELECT student_id FROM memorization_plans WHERE id = ?', [id]);
      if (!p) throw new Error('الخطة غير موجودة');
      if (user.role === 'teacher' && !canEditStudent(user, p.student_id)) throw new Error('غير مصرح');
      const fields: Record<string, unknown> = {};
      for (const key of ['status', 'notes']) if (body?.[key] !== undefined) fields[key] = S(body[key]);
      for (const key of ['surah', 'from_ayah', 'to_ayah', 'progress_percent']) if (body?.[key] !== undefined) fields[key] = N(body[key]);
      if (body?.start_date) fields.start_date = DATE(body.start_date);
      if (body?.target_date) fields.target_date = DATE(body.target_date);
      const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', ');
      if (sets) run(`UPDATE memorization_plans SET ${sets} WHERE id = ?`, [...Object.values(fields), id]);
    },
    remove: ({ user }, id) => { run("UPDATE memorization_plans SET status = 'cancelled' WHERE id = ?", [id]); audit(user, 'plan.cancel', 'memorization_plan', id); },
  },

  /* ================= سجلات المراجعة ================= */
  revision_records: {
    view: 'memorization.view', manage: 'memorization.manage',
    list: ({ user, url }) => {
      let where = 'WHERE 1=1'; const params: unknown[] = [];
      if (user.role === 'student') { where += ' AND rr.student_id = ?'; params.push(user.student_id); }
      const student = url?.searchParams.get('student');
      if (student) { where += ' AND rr.student_id = ?'; params.push(N(student)); }
      const rows = query(`SELECT rr.*, u.name as student_name FROM revision_records rr JOIN students s ON s.id = rr.student_id JOIN users u ON u.id = s.user_id ${where} ORDER BY rr.last_date DESC`, params);
      return { rows };
    },
    create: ({ body, user }) => {
      const studentId = N(body?.student_id);
      if (user.role === 'teacher' && !canEditStudent(user, studentId)) throw new Error('الطالب ليس ضمن طلابك');
      return run('INSERT INTO revision_records(student_id, teacher_id, surah, juz, hizb, last_date, result_score, mastery, notes) VALUES(?,?,?,?,?,?,?,?,?)',
        [studentId, user.teacher_id ?? null, N(body?.surah) || 1, N(body?.juz) || null, N(body?.hizb) || null, DATE(body?.last_date, today())!, N(body?.result_score) || null, N(body?.mastery) || 3, S(body?.notes)]).lastInsertRowid;
    },
    update: ({ body }, id) => {
      const fields: Record<string, unknown> = {};
      for (const key of ['notes']) if (body?.[key] !== undefined) fields[key] = S(body[key]);
      for (const key of ['result_score', 'mastery', 'surah', 'juz', 'hizb']) if (body?.[key] !== undefined) fields[key] = N(body[key]);
      if (body?.last_date) fields.last_date = DATE(body.last_date);
      const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', ');
      if (sets) run(`UPDATE revision_records SET ${sets} WHERE id = ?`, [...Object.values(fields), id]);
    },
    remove: (_c, id) => { run('DELETE FROM revision_records WHERE id = ?', [id]); },
  },

  /* ================= المحتوى التعليمي ================= */
  materials: {
    view: 'materials.view', manage: 'materials.manage',
    list: ({ user, url }) => {
      let where = 'WHERE 1=1'; const params: unknown[] = [];
      if (user.role === 'student') where += ` AND (m.visibility = 'all' OR (m.halaqa_id IS NOT NULL AND m.halaqa_id IN (SELECT halaqa_id FROM halaqa_students WHERE student_id = ${user.student_id})))`;
      else if (user.role === 'parent') where += ` AND m.visibility = 'all'`;
      if (user.role === 'teacher') where += ` AND (m.created_by = ${user.id} OR m.visibility = 'all')`;
      const q = url?.searchParams.get('q');
      if (q) { where += ' AND (m.title LIKE ? OR m.category LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
      const rows = query(`SELECT m.*, u.name as created_by_name FROM learning_materials m LEFT JOIN users u ON u.id = m.created_by ${where} ORDER BY m.id DESC`, params);
      return { rows };
    },
    create: ({ body, user }) => run('INSERT INTO learning_materials(title, type, category, level_id, halaqa_id, branch_id, url, description, visibility, created_by) VALUES(?,?,?,?,?,?,?,?,?,?)',
      [S(body?.title), S(body?.type) || 'lesson', S(body?.category), N(body?.level_id) || null, N(body?.halaqa_id) || null, N(body?.branch_id) || null, S(body?.url, 500), S(body?.description), S(body?.visibility) || 'all', user.id]).lastInsertRowid,
    update: ({ body }, id) => {
      const fields: Record<string, unknown> = {};
      for (const key of ['title', 'type', 'category', 'url', 'description', 'visibility']) if (body?.[key] !== undefined) fields[key] = S(body[key]);
      for (const key of ['level_id', 'halaqa_id', 'branch_id']) if (body?.[key] !== undefined) fields[key] = N(body[key]) || null;
      const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', ');
      if (sets) run(`UPDATE learning_materials SET ${sets} WHERE id = ?`, [...Object.values(fields), id]);
    },
    remove: ({ user }, id) => { run('DELETE FROM learning_materials WHERE id = ?', [id]); audit(user, 'material.delete', 'material', id); },
  },

  /* ================= باقات الاشتراك ================= */
  subscription_plans: {
    view: 'finance.view', manage: 'finance.manage',
    list: () => ({ rows: query('SELECT * FROM subscription_plans ORDER BY id') }),
    create: ({ body, user }) => {
      const id = run('INSERT INTO subscription_plans(name, period, price, currency, description, status) VALUES(?,?,?,?,?,?)',
        [S(body?.name), S(body?.period) || 'monthly', N(body?.price), setting('currency', 'EGP'), S(body?.description), 'active']).lastInsertRowid;
      audit(user, 'plan.create', 'subscription_plan', id, { name: body?.name });
      return id;
    },
    update: ({ user, body }, id) => {
      const fields: Record<string, unknown> = {};
      for (const key of ['name', 'period', 'description', 'status']) if (body?.[key] !== undefined) fields[key] = S(body[key]);
      if (body?.price !== undefined) fields.price = N(body.price);
      const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', ');
      if (sets) run(`UPDATE subscription_plans SET ${sets} WHERE id = ?`, [...Object.values(fields), id]);
      audit(user, 'plan.update', 'subscription_plan', id, fields);
    },
    remove: ({ user }, id) => { run("UPDATE subscription_plans SET status = 'inactive' WHERE id = ?", [id]); audit(user, 'plan.deactivate', 'subscription_plan', id); },
  },

  /* ================= المصروفات ================= */
  expenses: {
    view: 'finance.view', manage: 'finance.manage',
    list: ({ url }) => {
      let where = 'WHERE 1=1'; const params: unknown[] = [];
      const from = url?.searchParams.get('from'); const to = url?.searchParams.get('to'); const cat = url?.searchParams.get('category'); const branch = url?.searchParams.get('branch');
      if (from) { where += ' AND e.spent_at >= ?'; params.push(from); }
      if (to) { where += ' AND e.spent_at <= ?'; params.push(to); }
      if (cat && cat !== 'all') { where += ' AND e.category = ?'; params.push(cat); }
      if (branch && branch !== 'all') { where += ' AND e.branch_id = ?'; params.push(N(branch)); }
      const rows = query(`SELECT e.*, b.name as branch_name, u.name as recorded_by_name FROM expenses e LEFT JOIN branches b ON b.id = e.branch_id LEFT JOIN users u ON u.id = e.recorded_by ${where} ORDER BY e.spent_at DESC`, params);
      return { rows };
    },
    create: ({ body, user }) => {
      const id = run('INSERT INTO expenses(description, category, amount, branch_id, spent_at, recorded_by, notes) VALUES(?,?,?,?,?,?,?)',
        [S(body?.description), S(body?.category) || 'other', N(body?.amount), N(body?.branch_id) || null, DATE(body?.spent_at, today())!, user.id, S(body?.notes)]).lastInsertRowid;
      audit(user, 'expense.create', 'expense', id, { amount: body?.amount });
      return id;
    },
    update: ({ user, body }, id) => {
      const fields: Record<string, unknown> = {};
      for (const key of ['description', 'category', 'notes']) if (body?.[key] !== undefined) fields[key] = S(body[key]);
      if (body?.amount !== undefined) fields.amount = N(body.amount);
      if (body?.branch_id !== undefined) fields.branch_id = N(body.branch_id) || null;
      if (body?.spent_at) fields.spent_at = DATE(body.spent_at);
      const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', ');
      if (sets) run(`UPDATE expenses SET ${sets} WHERE id = ?`, [...Object.values(fields), id]);
      audit(user, 'expense.update', 'expense', id, fields);
    },
    remove: ({ user }, id) => { run('DELETE FROM expenses WHERE id = ?', [id]); audit(user, 'expense.delete', 'expense', id); },
  },

  /* ================= الاختبارات ================= */
  exams: {
    view: 'exams.view', manage: 'exams.manage',
    list: ({ user, url }) => {
      let where = 'WHERE 1=1'; const params: unknown[] = [];
      if (user.role === 'teacher') { where += ' AND e.teacher_id = ?'; params.push(user.teacher_id); }
      const status = url?.searchParams.get('status');
      if (status && status !== 'all') { where += ' AND e.status = ?'; params.push(status); }
      const rows = query(
        `SELECT e.*, u.name as teacher_name, u2.name as student_name, h.name as halaqa_name,
          (SELECT COUNT(*) FROM exam_results er WHERE er.exam_id = e.id) as results_count
         FROM exams e LEFT JOIN teachers t ON t.id = e.teacher_id LEFT JOIN users u ON u.id = t.user_id
         LEFT JOIN students s ON s.id = e.student_id LEFT JOIN users u2 ON u2.id = s.user_id
         LEFT JOIN halaqat h ON h.id = e.halaqa_id ${where} ORDER BY e.exam_date DESC`, params);
      return { rows };
    },
    create: ({ body, user }) => {
      const id = run('INSERT INTO exams(title, type, scope, student_id, halaqa_id, teacher_id, exam_date, max_score, status, notes, created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        [S(body?.title), S(body?.type) || 'memorization', S(body?.scope) || 'halaqa', N(body?.student_id) || null, N(body?.halaqa_id) || null, user.teacher_id ?? N(body?.teacher_id) ?? null,
         DATE(body?.exam_date, today())!, N(body?.max_score) || 100, 'scheduled', S(body?.notes), user.id]).lastInsertRowid;
      // إشعار الطلاب
      let studentIds: number[] = [];
      if (N(body?.student_id)) studentIds = [N(body?.student_id)];
      else if (N(body?.halaqa_id)) studentIds = query<{ student_id: number }>('SELECT student_id FROM halaqa_students WHERE halaqa_id = ? AND status = ?', [N(body?.halaqa_id), 'active']).map((r) => r.student_id);
      const users = studentIds.map((sid) => get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [sid])?.user_id).filter(Boolean) as number[];
      notify(users, 'exam', 'اختبار جديد', `تم جدولة اختبار «${S(body?.title)}» بتاريخ ${DATE(body?.exam_date)}`, '/student/exams', 'exam', id);
      return id;
    },
    update: ({ body }, id) => {
      const fields: Record<string, unknown> = {};
      for (const key of ['title', 'type', 'status', 'notes']) if (body?.[key] !== undefined) fields[key] = S(body[key]);
      if (body?.exam_date) fields.exam_date = DATE(body.exam_date);
      if (body?.max_score !== undefined) fields.max_score = N(body.max_score);
      const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', ');
      if (sets) run(`UPDATE exams SET ${sets} WHERE id = ?`, [...Object.values(fields), id]);
    },
    remove: (_c, id) => { run('DELETE FROM exams WHERE id = ?', [id]); },
  },

  /* ================= الواجبات ================= */
  assignments: {
    view: 'assignments.view', manage: 'assignments.manage',
    list: ({ user, url }) => {
      let where = 'WHERE 1=1'; const params: unknown[] = [];
      if (user.role === 'teacher') { where += ' AND a.teacher_id = ?'; params.push(user.teacher_id); }
      const rows = query(
        `SELECT a.*, u.name as teacher_name, h.name as halaqa_name,
          (SELECT COUNT(*) FROM assignment_targets at2 WHERE at2.assignment_id = a.id) as targets_count,
          (SELECT COUNT(*) FROM assignment_submissions asub WHERE asub.assignment_id = a.id) as submissions_count,
          (SELECT COUNT(*) FROM assignment_submissions asub WHERE asub.assignment_id = a.id AND asub.status='graded') as graded_count
         FROM assignments a LEFT JOIN teachers t ON t.id = a.teacher_id LEFT JOIN users u ON u.id = t.user_id
         LEFT JOIN halaqat h ON h.id = a.halaqa_id ${where} ORDER BY a.id DESC`, params);
      return { rows };
    },
    create: ({ body, user }) => {
      if (!S(body?.title)) throw new Error('عنوان الواجب مطلوب');
      const id = run('INSERT INTO assignments(title, description, teacher_id, halaqa_id, due_date, status) VALUES(?,?,?,?,?,?)',
        [S(body?.title), S(body?.description), user.teacher_id ?? N(body?.teacher_id) ?? null, N(body?.halaqa_id) || null, DATE(body?.due_date), 'active']).lastInsertRowid;
      if (N(body?.halaqa_id)) {
        const students = query<{ student_id: number }>('SELECT student_id FROM halaqa_students WHERE halaqa_id = ? AND status = ?', [N(body?.halaqa_id), 'active']);
        for (const st of students) run('INSERT OR IGNORE INTO assignment_targets(assignment_id, student_id) VALUES(?,?)', [id, st.student_id]);
        const users = students.map((st) => get<{ user_id: number }>('SELECT user_id FROM students WHERE id = ?', [st.student_id])?.user_id).filter(Boolean) as number[];
        notify(users, 'assignment', 'واجب جديد', `أضاف معلمك واجبًا جديدًا: ${S(body?.title)}`, '/student/assignments', 'assignment', id);
      }
      return id;
    },
    update: ({ body }, id) => {
      const fields: Record<string, unknown> = {};
      for (const key of ['title', 'description', 'status']) if (body?.[key] !== undefined) fields[key] = S(body[key]);
      if (body?.due_date !== undefined) fields.due_date = DATE(body.due_date);
      if (body?.halaqa_id !== undefined) fields.halaqa_id = N(body.halaqa_id) || null;
      const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', ');
      if (sets) run(`UPDATE assignments SET ${sets} WHERE id = ?`, [...Object.values(fields), id]);
    },
    remove: ({ user }, id) => { run("UPDATE assignments SET status = 'archived' WHERE id = ?", [id]); audit(user, 'assignment.archive', 'assignment', id); },
  },
};

/** هل يمكن للمعلم تعديل بيانات هذا الطالب؟ (يكون ضمن حلقاته) */
export function canEditStudent(user: SessionUser, studentId: number): boolean {
  if (staff(user)) return true;
  if (user.role === 'teacher' && user.teacher_id) {
    return !!get(`SELECT 1 FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE hs.student_id = ? AND h.teacher_id = ?`, [studentId, user.teacher_id]);
  }
  return false;
}

export function teacherOfUser(user: SessionUser): number | null {
  if (user.role === 'teacher') return user.teacher_id ?? null;
  if (staff(user)) return null;
  return null;
}

export function resourceId(url?: URL): number {
  const seg = url?.pathname.split('/').filter(Boolean) ?? [];
  return Number(seg[seg.length - 1]);
}

export { staff as isStaffRole };
export type { Role };
