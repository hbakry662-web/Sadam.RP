// تسميات الأدوار للاستخدام في العميل (بدون الاعتماد على الكود الخادمي)
export const ROLE_LABEL: Record<string, string> = {
  super_admin: 'المدير العام',
  admin: 'مسؤول إداري',
  supervisor: 'مشرف أكاديمي',
  accountant: 'محاسب',
  branch_manager: 'مدير فرع',
  teacher: 'معلم',
  student: 'طالب',
  parent: 'ولي أمر',
};
export const STAFF_ROLES = ['super_admin', 'admin', 'supervisor', 'accountant', 'branch_manager'];
