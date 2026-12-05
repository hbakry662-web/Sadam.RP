export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
export function nowStamp(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(b + 'T00:00:00Z').getTime() - new Date(a + 'T00:00:00Z').getTime()) / 86400000);
}
export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso.replace(' ', 'T') + (iso.endsWith('Z') ? '' : 'Z'));
  if (isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}
export function fmtDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso.replace(' ', 'T') + (iso.endsWith('Z') ? '' : 'Z'));
  if (isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('ar-EG', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
}
export function fmtDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso.replace(' ', 'T') + (iso.endsWith('Z') ? '' : 'Z'));
  if (isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('ar-EG', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
}
export function fmtTime(t?: string | null): string {
  if (!t) return '—';
  return t.slice(0, 5);
}
export function fmtMoney(amount: number | null | undefined, currency = 'EGP'): string {
  const v = Number(amount ?? 0);
  const cur = currency === 'EGP' ? 'ج.م' : currency;
  return `${v.toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ${cur}`;
}
export const WEEKDAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export function dayName(d: number): string { return WEEKDAYS_AR[d % 7] ?? ''; }

export const CLASS_TYPES: Record<string, string> = {
  memorization: 'حفظ', review: 'مراجعة', recitation: 'تلاوة', tajweed: 'تجويد',
  correction: 'تصحيح تلاوة', exam: 'اختبار وتسميع', individual: 'حصة فردية', group: 'حلقة جماعية',
};
export const HALAQA_TYPES: Record<string, string> = {
  memorization: 'حفظ', review: 'مراجعة', tajweed: 'تجويد', ijaza: 'إجازة', kids: 'ناشئة', intensive: 'مكثفة',
};
export const ATTENDANCE_STATUS: Record<string, string> = { present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'بعذر' };
export const SUBMISSION_STATUS: Record<string, string> = { new: 'جديد', in_review: 'قيد المراجعة', reviewed: 'تمت المراجعة', retry: 'يحتاج إعادة', approved: 'معتمد' };
export const EXAM_TYPES: Record<string, string> = { memorization: 'حفظ', tajweed: 'تجويد', recitation: 'تلاوة', periodic: 'دوري', monthly: 'شهري', final: 'نهائي' };
export const ASSESS_PERIODS: Record<string, string> = { weekly: 'أسبوعي', monthly: 'شهري', quarterly: 'ثلاثة أشهر', level_end: 'نهاية المستوى', yearly: 'سنوي' };
export const PAY_METHODS: Record<string, string> = { cash: 'نقدي', bank: 'تحويل بنكي', wallet: 'محفظة إلكترونية', other: 'أخرى' };
export const EXPENSE_CATEGORIES: Record<string, string> = { salaries: 'رواتب ومكافآت', admin: 'إدارية', tech: 'اشتراكات تقنية', marketing: 'تسويق', other: 'أخرى' };
export const SUB_PERIODS: Record<string, string> = { monthly: 'شهري', quarterly: 'ربع سنوي', semiannual: 'نصف سنوي', yearly: 'سنوي', custom: 'مخصص' };
export const CERT_TYPES: Record<string, string> = {
  surah_complete: 'إتمام حفظ سورة', juz_complete: 'إتمام حفظ جزء', multi_juz: 'إتمام أجزاء متعددة',
  full_quran: 'إتمام حفظ القرآن كاملًا', tajweed_course: 'اجتياز دورة تجويد', program: 'اجتياز برنامج تعليمي',
  excellence: 'تميز وتفوق', level_complete: 'إتمام مستوى دراسي',
};
export const ALERT_SEVERITY: Record<string, string> = { low: 'منخفضة', medium: 'متوسطة', high: 'عالية' };
export const ALERT_CATEGORY: Record<string, string> = { academic: 'أكاديمي', admin: 'إداري', financial: 'مالي' };
export const APPLICATION_STATUS: Record<string, string> = { new: 'جديد', in_review: 'قيد المراجعة', accepted: 'مقبول', rejected: 'مرفوض', needs_info: 'يحتاج استكمال بيانات' };
export const MATERIAL_TYPES: Record<string, string> = { lesson: 'درس مكتوب', pdf: 'ملف PDF', audio: 'تسجيل صوتي', video: 'فيديو تعليمي', link: 'رابط خارجي', tajweed: 'دروس التجويد', guide: 'تعليمات حفظ ومراجعة' };

export function gradeBadge(score: number | null | undefined): { label: string; cls: string } {
  if (score == null) return { label: '—', cls: 'bg-ink-100 text-ink-500' };
  if (score >= 90) return { label: 'ممتاز', cls: 'bg-ok-50 text-ok-600' };
  if (score >= 80) return { label: 'جيد جدًا', cls: 'bg-brand-50 text-brand-700' };
  if (score >= 65) return { label: 'جيد', cls: 'bg-info-50 text-info-600' };
  if (score >= 50) return { label: 'مقبول', cls: 'bg-warn-50 text-warn-600' };
  return { label: 'ضعيف', cls: 'bg-danger-50 text-danger-600' };
}

export function initials(name: string): string {
  const parts = (name || '').trim().split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0]).join('');
}

export function parseMeetingDays(json: string): number[] {
  try { const arr = JSON.parse(json); return Array.isArray(arr) ? arr : [6]; } catch { return [6]; }
}

export function csvEscape(v: unknown): string {
  const s = String(v ?? '');
  return /["\n,]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export function toCsv(headers: string[], rows: unknown[][]): string {
  const bom = '\uFEFF';
  return bom + headers.map(csvEscape).join(',') + '\n' + rows.map((r) => r.map(csvEscape).join(',')).join('\n');
}
