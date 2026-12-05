export const ROLES = ['super_admin', 'admin', 'supervisor', 'accountant', 'branch_manager', 'teacher', 'student', 'parent'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: 'المدير العام',
  admin: 'مسؤول إداري',
  supervisor: 'مشرف أكاديمي',
  accountant: 'محاسب',
  branch_manager: 'مدير فرع',
  teacher: 'معلم',
  student: 'طالب',
  parent: 'ولي أمر',
};

export const STAFF_ROLES: Role[] = ['super_admin', 'admin', 'supervisor', 'accountant', 'branch_manager'];

export type Perm =
  | 'dashboard.view'
  | 'students.view' | 'students.manage'
  | 'teachers.view' | 'teachers.manage'
  | 'parents.view' | 'parents.manage'
  | 'halaqat.view' | 'halaqat.manage'
  | 'classes.view' | 'classes.manage'
  | 'schedule.view' | 'schedule.manage'
  | 'attendance.view' | 'attendance.record'
  | 'memorization.view' | 'memorization.manage'
  | 'recitations.view' | 'recitations.review' | 'recitations.archive'
  | 'exams.view' | 'exams.manage'
  | 'assessments.view' | 'assessments.manage' | 'assessments.review'
  | 'assignments.view' | 'assignments.manage'
  | 'materials.view' | 'materials.manage'
  | 'finance.view' | 'finance.manage' | 'finance.teacher_payments'
  | 'reports.view'
  | 'branches.view' | 'branches.manage'
  | 'users.manage'
  | 'settings.manage'
  | 'audit.view'
  | 'certificates.view' | 'certificates.request' | 'certificates.approve' | 'certificates.issue' | 'certificates.revoke'
  | 'enrollment.view' | 'enrollment.manage'
  | 'alerts.view' | 'alerts.handle'
  | 'messages.use';

const CATALOG: Array<[Perm, string, string]> = [
  ['dashboard.view', 'عرض لوحة التحكم', 'عام'],
  ['students.view', 'عرض الطلاب', 'الطلاب'], ['students.manage', 'إدارة الطلاب', 'الطلاب'],
  ['teachers.view', 'عرض المعلمين', 'المعلمون'], ['teachers.manage', 'إدارة المعلمين', 'المعلمون'],
  ['parents.view', 'عرض أولياء الأمور', 'الطلاب'], ['parents.manage', 'إدارة أولياء الأمور', 'الطلاب'],
  ['halaqat.view', 'عرض الحلقات', 'الحلقات'], ['halaqat.manage', 'إدارة الحلقات', 'الحلقات'],
  ['classes.view', 'عرض الحصص', 'الحصص'], ['classes.manage', 'إدارة الحصص', 'الحصص'],
  ['schedule.view', 'عرض الجداول', 'الجداول'], ['schedule.manage', 'إدارة الجداول', 'الجداول'],
  ['attendance.view', 'عرض الحضور', 'الحضور'], ['attendance.record', 'تسجيل الحضور', 'الحضور'],
  ['memorization.view', 'عرض خطط الحفظ', 'الأكاديمي'], ['memorization.manage', 'إدارة خطط الحفظ', 'الأكاديمي'],
  ['recitations.view', 'عرض التسجيلات', 'التسميع'], ['recitations.review', 'تقييم التسجيلات', 'التسميع'], ['recitations.archive', 'إدارة الأرشيف', 'التسميع'],
  ['exams.view', 'عرض الاختبارات', 'الاختبارات'], ['exams.manage', 'إدارة الاختبارات', 'الاختبارات'],
  ['assessments.view', 'عرض التقييمات', 'التقييمات'], ['assessments.manage', 'إضافة التقييمات', 'التقييمات'], ['assessments.review', 'اعتماد التقييمات', 'التقييمات'],
  ['assignments.view', 'عرض الواجبات', 'الواجبات'], ['assignments.manage', 'إدارة الواجبات', 'الواجبات'],
  ['materials.view', 'عرض المحتوى التعليمي', 'المحتوى'], ['materials.manage', 'إدارة المحتوى التعليمي', 'المحتوى'],
  ['finance.view', 'عرض البيانات المالية', 'المالية'], ['finance.manage', 'إدارة العمليات المالية', 'المالية'], ['finance.teacher_payments', 'مستحقات المعلمين', 'المالية'],
  ['reports.view', 'التقارير', 'التقارير'],
  ['branches.view', 'عرض الفروع', 'الفروع'], ['branches.manage', 'إدارة الفروع', 'الفروع'],
  ['users.manage', 'إدارة المستخدمين والصلاحيات', 'الإدارة'],
  ['settings.manage', 'إعدادات النظام', 'الإدارة'],
  ['audit.view', 'سجل العمليات', 'الإدارة'],
  ['certificates.view', 'عرض الشهادات', 'الشهادات'], ['certificates.request', 'ترشيح طالب لشهادة', 'الشهادات'],
  ['certificates.approve', 'اعتماد الشهادات', 'الشهادات'], ['certificates.issue', 'إصدار الشهادات', 'الشهادات'], ['certificates.revoke', 'إلغاء الشهادات', 'الشهادات'],
  ['enrollment.view', 'عرض طلبات التسجيل', 'التسجيل'], ['enrollment.manage', 'إدارة طلبات التسجيل', 'التسجيل'],
  ['alerts.view', 'عرض التنبيهات الذكية', 'التنبيهات'], ['alerts.handle', 'معالجة التنبيهات', 'التنبيهات'],
  ['messages.use', 'المراسلات', 'المراسلات'],
];

export const PERMISSION_CATALOG = CATALOG.map(([key, name, category]) => ({ key, name, category }));

const ROLE_PERMS: Record<Role, Perm[] | '*'> = {
  super_admin: '*',
  admin: ['dashboard.view','students.view','students.manage','teachers.view','teachers.manage','parents.view','parents.manage',
    'halaqat.view','halaqat.manage','classes.view','classes.manage','schedule.view','schedule.manage','attendance.view','attendance.record',
    'memorization.view','memorization.manage','recitations.view','recitations.review','exams.view','exams.manage',
    'assessments.view','assessments.review','assignments.view','assignments.manage','materials.view','materials.manage',
    'finance.view','reports.view','branches.view','certificates.view','certificates.approve','certificates.issue',
    'enrollment.view','enrollment.manage','alerts.view','alerts.handle','messages.use'],
  supervisor: ['dashboard.view','students.view','teachers.view','halaqat.view','classes.view','schedule.view','attendance.view',
    'memorization.view','recitations.view','recitations.review','exams.view','assessments.view','assessments.review',
    'assignments.view','reports.view','branches.view','certificates.view','certificates.approve','alerts.view','alerts.handle','messages.use'],
  accountant: ['dashboard.view','students.view','finance.view','finance.manage','finance.teacher_payments','reports.view','branches.view','alerts.view','messages.use'],
  branch_manager: ['dashboard.view','students.view','students.manage','teachers.view','teachers.manage','parents.view','parents.manage',
    'halaqat.view','halaqat.manage','classes.view','classes.manage','schedule.view','schedule.manage','attendance.view','attendance.record',
    'memorization.view','recitations.view','exams.view','exams.manage','assessments.view','assignments.view','assignments.manage',
    'materials.view','reports.view','branches.view','enrollment.view','enrollment.manage','certificates.view','alerts.view','alerts.handle','messages.use'],
  teacher: ['dashboard.view','students.view','halaqat.view','classes.view','schedule.view','attendance.view','attendance.record',
    'memorization.view','memorization.manage','recitations.view','recitations.review','exams.view','exams.manage',
    'assessments.view','assessments.manage','assignments.view','assignments.manage','materials.view',
    'reports.view','certificates.view','certificates.request','alerts.view','messages.use'],
  student: ['dashboard.view','recitations.view','assignments.view','materials.view','certificates.view','messages.use'],
  parent: ['dashboard.view','recitations.view','assignments.view','materials.view','certificates.view','finance.view','messages.use'],
};

// Cached DB overrides (role_permissions table) — synced from DB on first use
let dbOverrides: Record<string, Perm[]> | null = null;
export function invalidatePermCache() { dbOverrides = null; }

export function rolePerms(role: Role): Perm[] {
  if (!dbOverrides) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { query } = require('./db') as typeof import('./db');
      const rows = query<{ role_key: string; permission_key: string }>('SELECT role_key, permission_key FROM role_permissions');
      dbOverrides = {};
      for (const r of rows) (dbOverrides[r.role_key] ??= []).push(r.permission_key as Perm);
    } catch { dbOverrides = {}; }
  }
  const dbSet = dbOverrides[role];
  const base = ROLE_PERMS[role];
  if (base === '*') return CATALOG.map((c) => c[0]);
  const set = new Set<Perm>(base);
  if (dbSet) dbSet.forEach((p) => set.add(p));
  return [...set];
}

export function can(role: Role | undefined, perm: Perm): boolean {
  if (!role) return false;
  if (role === 'super_admin') return true;
  return rolePerms(role).includes(perm);
}

export function permsForRoles(roleKeys: string[]): Perm[] {
  const set = new Set<Perm>();
  for (const r of roleKeys) if (ROLES.includes(r as Role)) rolePerms(r as Role).forEach((p) => set.add(p));
  return [...set];
}

export function isStaff(role: Role): boolean { return STAFF_ROLES.includes(role); }
