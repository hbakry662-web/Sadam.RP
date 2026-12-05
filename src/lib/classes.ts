import { query } from '@/lib/db';

/** كشف تعارض مواعيد الحصص للمعلم نفسه أو للحلقة نفسها — يعيد رسائل عربية أو مصفوفة فارغة */
export function findConflicts(halaqaId: number | null, teacherId: number | null, date: string, start: string, end: string, excludeClass?: number) {
  const timeOverlap = `time(c.start_time) < time(?) AND time(?) < time(c.end_time)`;
  const params: unknown[] = [end, start];
  let where = `c.session_date = ? AND c.status = 'scheduled'`; params.unshift(date);
  if (excludeClass) where += ' AND c.id != ?';
  const out: string[] = [];
  if (teacherId) {
    const clash = query<{ title: string; start_time: string; end_time: string }>(`SELECT c.title, c.start_time, c.end_time FROM classes c WHERE ${where} AND c.teacher_id = ? AND ${timeOverlap}`,
      [...params, teacherId, ...(excludeClass ? [excludeClass] : []), end, start]);
    if (clash.length) out.push(`تعارض مع حصة «${clash[0].title}» للمعلم نفسه (${clash[0].start_time.slice(0, 5)}–${clash[0].end_time.slice(0, 5)})`);
  }
  if (halaqaId) {
    const clash = query<{ title: string; start_time: string; end_time: string }>(`SELECT c.title, c.start_time, c.end_time FROM classes c WHERE ${where} AND c.halaqa_id = ? AND ${timeOverlap}`,
      [...params, halaqaId, ...(excludeClass ? [excludeClass] : []), end, start]);
    if (clash.length) out.push(`تعارض مع حصة «${clash[0].title}» لنفس الحلقة (${clash[0].start_time.slice(0, 5)}–${clash[0].end_time.slice(0, 5)})`);
  }
  return out;
}
