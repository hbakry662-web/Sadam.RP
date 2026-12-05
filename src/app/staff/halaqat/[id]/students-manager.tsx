'use client';
import { useState } from 'react';
import { Plus, UserMinus, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui';
import { useToast } from '@/components/toast';

type Row = Record<string, unknown>;

export function HalaqaStudentsManager({ halaqaId, students, candidates }: { halaqaId: number; students: Row[]; candidates: Row[] }) {
  const [busy, setBusy] = useState<number | null>(null);
  const { push } = useToast();

  const act = async (studentId: number, action: 'add' | 'remove') => {
    setBusy(studentId);
    try {
      const res = await fetch(`/api/halaqat/${halaqaId}/students`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, student_id: studentId }) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', action === 'add' ? 'تم إضافة الطالب للحلقة' : 'تم إخراج الطالب من الحلقة');
      window.location.reload();
    } finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-ink-100 dark:divide-ink-700">
        {students.filter((s) => s.active_status === 'active').map((s) => (
          <li key={String(s.id)} className="flex items-center justify-between py-2.5 text-sm">
            <Link href={`/staff/students/${s.id}`} className="font-bold hover:text-brand-700">{String(s.name)}</Link>
            <div className="flex items-center gap-2">
              <span className="text-xs text-ink-400">منذ {String(s.joined_at).slice(0, 10)}</span>
              <button className="btn-outline btn-sm !text-danger-600" disabled={busy === s.id} onClick={() => void act(Number(s.id), 'remove')}>
                {busy === s.id ? <Loader2 size={12} className="animate-spin" /> : <UserMinus size={12} />} إخراج
              </button>
            </div>
          </li>
        ))}
        {!students.filter((s) => s.active_status === 'active').length && <li className="py-4 text-center text-sm text-ink-400">لا يوجد طلاب في الحلقة</li>}
      </ul>
      {candidates.length > 0 && (
        <div>
          <p className="label">إضافة طالب من الفرع:</p>
          <div className="flex flex-wrap gap-2">
            {candidates.map((c) => (
              <button key={String(c.id)} className="btn-outline btn-sm" disabled={busy === c.id} onClick={() => void act(Number(c.id), 'add')}>
                {busy === c.id ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />} {String(c.name)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
