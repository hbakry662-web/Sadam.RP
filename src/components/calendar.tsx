'use client';
import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { WEEKDAYS_AR, fmtTime } from '@/lib/utils';

export type CalEvent = {
  id: number; date: string; start: string; end: string; title: string; subtitle?: string;
  color?: 'green' | 'gold' | 'blue' | 'red'; status?: string;
};

const COLOR_CLS = {
  green: 'bg-brand-50 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200 border-brand-200 dark:border-brand-800',
  gold: 'bg-gold-500/10 text-gold-700 dark:text-gold-400 border-gold-500/30',
  blue: 'bg-info-50 text-info-700 dark:bg-info-500/15 dark:text-info-500 border-info-200 dark:border-info-800',
  red: 'bg-danger-50 text-danger-700 dark:bg-danger-500/15 dark:text-danger-500 border-danger-200 dark:border-danger-800',
};

const pad = (n: number) => String(n).padStart(2, '0');

export function ScheduleCalendar({ events, initialView = 'week' }: { events: CalEvent[]; initialView?: 'day' | 'week' | 'month' }) {
  const [view, setView] = useState<'day' | 'week' | 'month'>(initialView);
  const [cursor, setCursor] = useState(() => new Date());

  const shift = (dir: 1 | -1) => {
    const d = new Date(cursor);
    if (view === 'day') d.setDate(d.getDate() + dir);
    else if (view === 'week') d.setDate(d.getDate() + dir * 7);
    else d.setMonth(d.getMonth() + dir);
    setCursor(d);
  };

  const byDate = useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    for (const e of events) { (m.get(e.date) ?? m.set(e.date, []).get(e.date)!).push(e); }
    for (const arr of m.values()) arr.sort((a, b) => a.start.localeCompare(b.start));
    return m;
  }, [events]);

  const fmtDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  const monthLabel = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(cursor);
  const dayLabel = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(cursor);

  const weekDays = useMemo(() => {
    const d = new Date(cursor);
    d.setDate(d.getDate() - d.getDay());
    return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(x.getDate() + i); return x; });
  }, [cursor]);

  const monthGrid = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = new Date(first);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 42 }, (_, i) => { const x = new Date(start); x.setDate(x.getDate() + i); return x; });
  }, [cursor]);

  const today = new Date();
  const isToday = (d: Date) => d.toDateString() === today.toDateString();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <button className="btn-icon" onClick={() => shift(1)} aria-label="التالي"><ChevronRight size={18} /></button>
          <button className="btn-icon" onClick={() => shift(-1)} aria-label="السابق"><ChevronLeft size={18} /></button>
          <span className="font-bold text-ink-900 dark:text-ink-50">{view === 'month' ? monthLabel : dayLabel}</span>
        </div>
        <div className="flex gap-1 rounded-xl bg-ink-100 dark:bg-ink-700/60 p-1">
          {(['day', 'week', 'month'] as const).map((v) => (
            <button key={v} onClick={() => setView(v)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${view === v ? 'bg-surface dark:bg-ink-800 text-brand-700 dark:text-brand-300 shadow-soft' : 'text-ink-500'}`}>
              {v === 'day' ? 'يومي' : v === 'week' ? 'أسبوعي' : 'شهري'}
            </button>
          ))}
        </div>
      </div>

      {view === 'day' && (
        <DayColumn date={fmtDay(cursor)} events={byDate.get(fmtDay(cursor)) ?? []} />
      )}

      {view === 'week' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {weekDays.map((d) => {
            const key = fmtDay(d);
            return (
              <div key={key} className={`rounded-xl border p-3 ${isToday(d) ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-900/20' : 'border-ink-100 dark:border-ink-700 bg-surface dark:bg-ink-800/60'}`}>
                <div className="text-xs font-bold text-ink-500 dark:text-ink-300 mb-2">{WEEKDAYS_AR[d.getDay()]} <span className={isToday(d) ? 'text-brand-700' : ''}>{d.getDate()}/{d.getMonth() + 1}</span></div>
                <div className="space-y-2">
                  {(byDate.get(key) ?? []).map((e) => <EventChip key={e.id} e={e} />)}
                  {(byDate.get(key) ?? []).length === 0 && <div className="text-[11px] text-ink-300 dark:text-ink-500 py-2 text-center">—</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === 'month' && (
        <div className="rounded-xl border border-ink-100 dark:border-ink-700 overflow-hidden">
          <div className="grid grid-cols-7 bg-ink-100/60 dark:bg-ink-700/40">
            {WEEKDAYS_AR.map((w) => <div key={w} className="py-2 text-center text-xs font-bold text-ink-500">{w}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {monthGrid.map((d, i) => {
              const key = fmtDay(d);
              const evs = byDate.get(key) ?? [];
              return (
                <div key={i} className={`min-h-[84px] border-t border-s border-ink-100 dark:border-ink-700 p-1.5 ${d.getMonth() !== cursor.getMonth() ? 'opacity-40' : ''} ${isToday(d) ? 'bg-brand-50/50 dark:bg-brand-900/20' : ''}`}>
                  <div className={`text-xs font-bold mb-1 ${isToday(d) ? 'text-brand-700' : 'text-ink-400'}`}>{d.getDate()}</div>
                  <div className="space-y-1">
                    {evs.slice(0, 3).map((e) => (
                      <div key={e.id} className={`truncate rounded px-1.5 py-1 text-[11px] font-semibold border-s-2 ${COLOR_CLS[e.color ?? 'green']}`} title={`${fmtTime(e.start)} ${e.title}`}>
                        {fmtTime(e.start)} {e.title}
                      </div>
                    ))}
                    {evs.length > 3 && <div className="text-[10px] text-ink-400">+{evs.length - 3} أخرى</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function EventChip({ e }: { e: CalEvent }) {
  return (
    <div className={`rounded-lg border p-2 text-xs ${COLOR_CLS[e.color ?? 'green']}`}>
      <div className="font-bold">{fmtTime(e.start)} — {fmtTime(e.end)}</div>
      <div className="font-semibold truncate">{e.title}</div>
      {e.subtitle && <div className="text-[11px] opacity-80 truncate">{e.subtitle}</div>}
    </div>
  );
}

function DayColumn({ date, events }: { date: string; events: CalEvent[] }) {
  if (!events.length) return <div className="rounded-xl border border-dashed border-ink-200 dark:border-ink-600 p-8 text-center text-sm text-ink-400">لا توجد حصص في هذا اليوم</div>;
  return (
    <div className="space-y-3">
      {events.map((e) => (
        <div key={e.id} className={`rounded-xl border p-4 ${COLOR_CLS[e.color ?? 'green']}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold">{e.title}</span>
            <span className="text-sm font-semibold">{fmtTime(e.start)} — {fmtTime(e.end)}</span>
          </div>
          {e.subtitle && <div className="mt-1 text-sm opacity-85">{e.subtitle}</div>}
        </div>
      ))}
    </div>
  );
}
