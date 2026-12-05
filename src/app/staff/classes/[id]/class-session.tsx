'use client';
import { useState } from 'react';
import { Loader2, Save, CheckCircle2 } from 'lucide-react';
import { Section, Badge, EmptyState } from '@/components/ui';
import { useToast } from '@/components/toast';
import { ATTENDANCE_STATUS } from '@/lib/utils';

type Student = { id: number; name: string; attendance: string };

const OPTIONS = [
  { v: 'present', cls: 'bg-ok-500' },
  { v: 'absent', cls: 'bg-danger-500' },
  { v: 'late', cls: 'bg-warn-500' },
  { v: 'excused', cls: 'bg-info-500' },
];

export function ClassSession({ classId, canReport, initialStatus, initialReport, initialNotes, students }: {
  classId: number; canReport: boolean; initialStatus: string; initialReport: string; initialNotes: string; students: Student[];
}) {
  const [att, setAtt] = useState<Record<number, string>>(() => Object.fromEntries(students.map((s) => [s.id, s.attendance || 'present'])));
  const [report, setReport] = useState(initialReport);
  const [notes, setNotes] = useState(initialNotes);
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();

  const saveAttendance = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/classes/${classId}/attendance`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: students.map((s) => ({ student_id: s.id, status: att[s.id] })) }),
      });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', `تم حفظ حضور ${data.saved} طالب`);
    } finally { setBusy(false); }
  };

  const saveReport = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/classes/${classId}/report`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report, notes, status }),
      });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تم حفظ تقرير الحصة');
    } finally { setBusy(false); }
  };

  const counts = { present: 0, absent: 0, late: 0, excused: 0 };
  Object.values(att).forEach((v) => { counts[v as keyof typeof counts]++; });
  const attended = counts.present + counts.late;

  return (
    <div className="space-y-4">
      <Section title={`تسجيل الحضور والغياب (${students.length} طالب)`}
        actions={(
          <div className="flex items-center gap-3 text-xs">
            <Badge tone="green">حاضر: {counts.present}</Badge>
            <Badge tone="gold">متأخر: {counts.late}</Badge>
            <Badge tone="red">غائب: {counts.absent}</Badge>
            <Badge tone="blue">بعذر: {counts.excused}</Badge>
          </div>
        )}
      >
        {students.length ? (
          <>
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {students.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="text-sm font-bold">{s.name}</span>
                  <div className="flex gap-1" role="radiogroup">
                    {OPTIONS.map((o) => (
                      <button key={o.v} role="radio" aria-checked={att[s.id] === o.v}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${att[s.id] === o.v ? `${o.cls} text-white shadow-soft` : 'bg-ink-100 text-ink-500 dark:bg-ink-700 dark:text-ink-300 hover:bg-ink-200 dark:hover:bg-ink-600'}`}
                        onClick={() => setAtt((a) => ({ ...a, [s.id]: o.v }))}>
                        {ATTENDANCE_STATUS[o.v]}
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-end">
              <button className="btn-primary btn-sm" onClick={() => void saveAttendance()} disabled={busy}>
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} حفظ الحضور
              </button>
            </div>
            <p className="mt-2 text-xs text-ink-400">نسبة الحضور المتوقعة: {students.length ? Math.round((attended / students.length) * 100) : 0}%</p>
          </>
        ) : <EmptyState title="لا يوجد طلاب في الحلقة" />}
      </Section>

      {canReport && (
        <Section title="تقرير الحصة" icon={<CheckCircle2 size={17} className="text-brand-700" />}>
          <div className="space-y-3">
            <textarea className="input" rows={3} placeholder="ما تم إنجازه في الحصة: الورد، التسميعات، الملاحظات..." value={report} onChange={(e) => setReport(e.target.value)} />
            <input className="input" placeholder="الواجب المطلوب / ملاحظات للإدارة" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <div className="flex flex-wrap items-center gap-3">
              <select className="select w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="scheduled">مجدولة</option>
                <option value="completed">إنهاء الحصة (مكتملة)</option>
                <option value="cancelled">إلغاء الحصة</option>
              </select>
              <button className="btn-primary btn-sm" onClick={() => void saveReport()} disabled={busy}>
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} حفظ التقرير وإنهاء
              </button>
            </div>
            <p className="text-xs text-ink-400">حفظ التقرير يُسجَّل في سجل الحلقة والطالب، ويُفعِّل تنبيه «حصة بدون تقرير» إن تُرك فارغًا بعد الاكتمال.</p>
          </div>
        </Section>
      )}
    </div>
  );
}
