import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { PageHeader, Section, Badge, EmptyState } from '@/components/ui';
import { AudioPlayer } from '@/components/audio';
import { fmtDateShort, SUBMISSION_STATUS } from '@/lib/utils';
import { surahLabelSafe } from '@/lib/recitation-utils';

export const dynamic = 'force-dynamic';

const STATUS_TONE: Record<string, 'green' | 'red' | 'blue' | 'gold' | 'gray'> = {
  new: 'gold', in_review: 'blue', reviewed: 'blue', retry: 'red', approved: 'green',
};

export default async function ParentRecitationsPage() {
  const user = await currentUser();
  if (!user || !user.parent_id) redirect('/login');
  const rows = query(
    `SELECT ar.*, u.name as student_name, u2.name as reviewer_name FROM audio_records ar
     JOIN students s ON s.id = ar.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN users u2 ON u2.id = ar.reviewed_by
     WHERE ar.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?)
     ORDER BY ar.created_at DESC LIMIT 60`, [user.parent_id]);
  return (
    <div>
      <PageHeader title="تسميع الأبناء" subtitle="تسجيلات أبنائك وتقييمات المعلم — يمكنك الاستماع ومتابعة التطور" />
      <div className="card card-pad">
        {rows.length ? (
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {rows.map((r) => (
              <li key={String(r.id)} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div>
                    <b>{String(r.student_name)}</b>
                    <span className="text-sm text-ink-400"> — {surahLabelSafe(Number(r.surah))} (آيات {String(r.from_ayah)}–{String(r.to_ayah)}) • {fmtDateShort(String(r.created_at))}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={STATUS_TONE[String(r.status)] ?? 'gray'}>{SUBMISSION_STATUS[String(r.status)]}</Badge>
                    {r.reviewed_by_name && <span className="text-xs text-ink-400">راجعه: {String(r.reviewed_by_name)}</span>}
                  </div>
                </div>
                {r.file_id ? <AudioPlayer src={`/api/files/${r.file_id}`} /> : <span className="text-xs text-ink-400">بيانات تجريبية بدون ملف</span>}
                {r.mistakes && <p className="text-xs text-danger-600 mt-1.5">ملاحظات المعلم: {String(r.mistakes)}</p>}
                {r.notes && <p className="text-xs text-ink-500 mt-0.5">{String(r.notes)}</p>}
              </li>
            ))}
          </ul>
        ) : <EmptyState title="لا توجد تسجيلات لأبنائك بعد" hint="بعد أول تسميع من أبنائك ستظهر التسجيلات هنا" />}
      </div>
    </div>
  );
}
