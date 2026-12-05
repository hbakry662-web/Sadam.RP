'use client';
import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import { useToast } from './toast';
import { Badge, EmptyState } from './ui';
import { fmtDateTime } from '@/lib/utils';

type Notif = { id: number; type: string; title: string; body: string; link: string; read: number; created_at: string };

const TYPE_ICON: Record<string, string> = {
  schedule: '📅', exam: '📝', exam_result: '🎯', assignment: '📚', assignment_graded: '✅',
  recitation: '🎙️', attendance: '🚸', payment: '💰', invoice: '🧾', subscription: '⏳',
  certificate: '🏅', plan: '📖', halaqa: '⭕', message: '✉️', alert: '🔔', assessment: '📊', system: '⚙️',
};

export function NotificationsPage({ title = 'الإشعارات' }: { title?: string }) {
  const [rows, setRows] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/notifications/list');
      const data = await res.json();
      if (res.ok) setRows(data.rows ?? []);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const markAll = async () => {
    await fetch('/api/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ all: true }) });
    push('success', 'تم تعليم الكل كمقروء');
    load();
  };
  const markOne = async (id: number) => {
    await fetch('/api/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    load();
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div>;
  const unread = rows.filter((r) => !r.read).length;
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-ink-500">{unread ? `لديك ${unread} إشعارات غير مقروءة` : 'لا توجد إشعارات جديدة'}</p>
        {unread > 0 && <button className="btn-outline btn-sm" onClick={() => void markAll()}><CheckCheck size={14} /> تعليم الكل كمقروء</button>}
      </div>
      <div className="card divide-y divide-ink-100 dark:divide-ink-700">
        {rows.length ? rows.map((n) => (
          <div key={n.id} className={`flex items-start gap-3 p-4 ${n.read ? '' : 'bg-brand-50/50 dark:bg-brand-900/20'}`}>
            <span className="text-xl">{TYPE_ICON[n.type] ?? '🔔'}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm">{n.title}</span>
                {!n.read && <Badge tone="green">جديد</Badge>}
              </div>
              <p className="text-sm text-ink-500 dark:text-ink-300 mt-0.5">{n.body}</p>
              <div className="flex items-center gap-3 mt-1.5">
                <span className="text-[11px] text-ink-400">{fmtDateTime(n.created_at)}</span>
                {n.link && <a href={n.link} className="text-[11px] font-bold text-brand-700 dark:text-brand-300 hover:underline" onClick={() => void markOne(n.id)}>التفاصيل ←</a>}
                {!n.read && <button className="text-[11px] text-ink-400 hover:text-ink-700" onClick={() => void markOne(n.id)}>تعليم كمقروء</button>}
              </div>
            </div>
          </div>
        )) : <EmptyState icon={<Bell size={24} />} title="لا توجد إشعارات" hint="ستظهر هنا إشعارات الحصص والواجبات والنتائج والمدفوعات" />}
      </div>
    </div>
  );
}
