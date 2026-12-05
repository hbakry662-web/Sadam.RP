'use client';
import { DataTable, type Column } from '@/components/data-table';
import { Badge } from '@/components/ui';
import { fmtDateTime } from '@/lib/utils';

type Row = Record<string, unknown>;

const ACTION_LABEL: Record<string, string> = {
  'auth.login': 'تسجيل دخول', 'auth.change_password': 'تغيير كلمة مرور',
  'student.create': 'إضافة طالب', 'student.update': 'تعديل طالب', 'student.suspend': 'إيقاف طالب',
  'student.move_halaqa': 'نقل طالب بين حلقات', 'student.move_branch': 'نقل طالب بين فروع', 'student.assign_halaqa': 'إسناد طالب لحلقة',
  'student.reset_password': 'إعادة تعيين كلمة مرور طالب',
  'teacher.create': 'إضافة معلم', 'teacher.update': 'تعديل معلم',
  'halaqa.add_student': 'إضافة طالب لحلقة', 'halaqa.remove_student': 'إخراج طالب من حلقة',
  'class.create': 'جدولة حصة', 'class.reschedule': 'نقل حصة', 'class.cancel': 'إلغاء حصة', 'class.delete': 'حذف حصة',
  'class.report': 'تقرير حصة', 'attendance.record': 'تسجيل حضور',
  'recitation.submit': 'إرسال تسميع', 'recitation.review': 'تقييم تسميع',
  'assessment.create': 'إضافة تقييم دوري', 'assessment.review': 'اعتماد تقييم',
  'exam.results': 'رصد نتائج اختبار',
  'assignment.submit': 'تسليم واجب', 'assignment.grade': 'تصحيح واجب', 'assignment.archive': 'أرشفة واجب',
  'invoice.create': 'إصدار فاتورة', 'payment.record': 'تسجيل دفعة',
  'expense.create': 'تسجيل مصروف', 'expense.update': 'تعديل مصروف', 'expense.delete': 'حذف مصروف',
  'plan.create': 'إنشاء باقة', 'plan.update': 'تعديل باقة', 'plan.deactivate': 'تعطيل باقة',
  'subscription.create': 'اشتراك جديد', 'teacher_payment.create': 'تسجيل مستحق معلم', 'teacher_payment.pay': 'صرف مستحق',
  'certificate.request': 'ترشيح لشهادة', 'certificate.issue': 'إصدار شهادة', 'certificate.reject': 'رفض شهادة', 'certificate.revoke': 'إلغاء شهادة',
  'user.create': 'إنشاء حساب', 'user.update': 'تعديل حساب', 'user.reset_password': 'إعادة تعيين كلمة مرور',
  'settings.update': 'تعديل الإعدادات', 'branch.create': 'إضافة فرع', 'branch.update': 'تعديل فرع', 'branch.deactivate': 'إيقاف فرع',
  'enrollment.status': 'مراجعة طلب تسجيل', 'enrollment.convert': 'تحويل طلب لطالب',
  'enrollment.public_apply': 'طلب تسجيل عام جديد',
  'material.delete': 'حذف محتوى تعليمي', 'alert.update': 'معالجة تنبيه',
  'seed.create_demo_data': 'إنشاء بيانات تجريبية',
};

export function AuditClient({ rows }: { rows: Row[] }) {
  const columns: Column<Row>[] = [
    { key: 'created_at', label: 'الوقت', sortVal: (r) => String(r.created_at), render: (r) => fmtDateTime(String(r.created_at)) },
    { key: 'user_name', label: 'المستخدم', render: (r) => <b>{String(r.user_name ?? 'النظام')}</b> },
    { key: 'user_role', label: 'الدور', hideOnMobile: true, render: (r) => String(r.user_role ?? '—') },
    { key: 'action', label: 'العملية', render: (r) => <Badge tone="blue">{ACTION_LABEL[String(r.action)] ?? String(r.action)}</Badge> },
    { key: 'entity_type', label: 'الكيان', hideOnMobile: true, render: (r) => `${String(r.entity_type ?? '—')} #${String(r.entity_id ?? '')}` },
    { key: 'details', label: 'التفاصيل', hideOnMobile: true, render: (r) => {
      try { return <span className="text-xs font-mono" dir="ltr">{String(r.details ?? '—').slice(0, 80)}</span>; } catch { return '—'; }
    } },
  ];
  return <DataTable columns={columns} rows={rows} searchKeys={['user_name', 'action', 'entity_type']} exportName="audit-log" emptyTitle="السجل فارغ" />;
}
