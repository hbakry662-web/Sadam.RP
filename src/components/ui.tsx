import { initials } from '@/lib/utils';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-900 dark:text-ink-50">{title}</h1>
        {subtitle && <p className="text-sm text-ink-500 dark:text-ink-300 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = '', pad = true }: { children: React.ReactNode; className?: string; pad?: boolean }) {
  return <div className={`card ${pad ? 'card-pad' : ''} ${className}`}>{children}</div>;
}

export function Section({ title, icon, actions, children, className = '' }: { title: string; icon?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={`card ${className}`}>
      <div className="flex items-center justify-between px-5 pt-5 md:px-6 md:pt-6">
        <h2 className="section-title">{icon}{title}</h2>
        {actions && <div className="flex items-center gap-2 no-print">{actions}</div>}
      </div>
      <div className="p-5 md:p-6 pt-4">{children}</div>
    </div>
  );
}

const TONES: Record<string, { bg: string; icon: string }> = {
  green: { bg: 'bg-brand-50 dark:bg-brand-900/40', icon: 'text-brand-700 dark:text-brand-300' },
  gold: { bg: 'bg-gold-500/15', icon: 'text-gold-700 dark:text-gold-400' },
  blue: { bg: 'bg-info-50 dark:bg-info-500/15', icon: 'text-info-600 dark:text-info-500' },
  red: { bg: 'bg-danger-50 dark:bg-danger-500/15', icon: 'text-danger-600 dark:text-danger-500' },
  gray: { bg: 'bg-ink-100 dark:bg-ink-700', icon: 'text-ink-600 dark:text-ink-200' },
};

export function StatCard({ label, value, icon, tone = 'green', hint }: { label: string; value: React.ReactNode; icon?: React.ReactNode; tone?: keyof typeof TONES; hint?: string }) {
  const t = TONES[tone];
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-ink-500 dark:text-ink-300">{label}</span>
        {icon && <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${t.bg} ${t.icon}`}>{icon}</span>}
      </div>
      <div className="text-2xl font-extrabold text-ink-900 dark:text-ink-50 leading-none">{value}</div>
      {hint && <div className="text-xs text-ink-400 dark:text-ink-400">{hint}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, hint, action }: { icon?: React.ReactNode; title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      {icon && <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-ink-100 dark:bg-ink-700 text-ink-400">{icon}</div>}
      <p className="font-bold text-ink-700 dark:text-ink-200">{title}</p>
      {hint && <p className="mt-1 text-sm text-ink-400 dark:text-ink-400 max-w-sm">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Progress({ value, tone = 'green' }: { value: number; tone?: 'green' | 'gold' | 'red' | 'blue' }) {
  const color = tone === 'gold' ? 'bg-gold-500' : tone === 'red' ? 'bg-danger-500' : tone === 'blue' ? 'bg-info-500' : 'bg-brand-600';
  return (
    <div className="h-2 w-full rounded-full bg-ink-100 dark:bg-ink-700 overflow-hidden">
      <div className={`h-full rounded-full ${color} transition-all duration-500`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

const AVATAR_COLORS = ['bg-brand-700', 'bg-gold-600', 'bg-info-600', 'bg-danger-500', 'bg-brand-500', 'bg-ink-500'];
export function Avatar({ name, size = 9 }: { name: string; size?: number }) {
  const idx = (name?.length ?? 0) % AVATAR_COLORS.length;
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full ${AVATAR_COLORS[idx]} text-white font-bold`} style={{ width: size * 4, height: size * 4, fontSize: size * 1.55 }}>
      {initials(name || '؟')}
    </span>
  );
}

export function Badge({ children, tone = 'gray' }: { children: React.ReactNode; tone?: 'green' | 'red' | 'blue' | 'gold' | 'gray' }) {
  const cls = { green: 'badge-green', red: 'badge-red', blue: 'badge-blue', gold: 'badge-gold', gray: 'badge-gray' }[tone];
  return <span className={cls}>{children}</span>;
}

export function KV({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-ink-100 dark:border-ink-700 py-2 last:border-0">
      <span className="text-xs text-ink-400 dark:text-ink-400">{k}</span>
      <span className="text-sm font-semibold text-ink-800 dark:text-ink-100">{v ?? '—'}</span>
    </div>
  );
}

export function Timeline({ items }: { items: Array<{ date: string; title: string; body?: React.ReactNode; tone?: 'green' | 'gold' | 'red' | 'blue' | 'gray' }> }) {
  const dot = { green: 'bg-brand-600', gold: 'bg-gold-500', red: 'bg-danger-500', blue: 'bg-info-500', gray: 'bg-ink-400' };
  return (
    <ol className="relative space-y-6 border-s-2 border-ink-100 dark:border-ink-700 ps-6">
      {items.map((it, i) => (
        <li key={i} className="relative">
          <span className={`absolute -start-[31px] top-1 h-3 w-3 rounded-full border-2 border-surface dark:border-ink-800 ${dot[it.tone ?? 'gray']}`} />
          <div className="text-xs text-ink-400 dark:text-ink-400 mb-1">{it.date}</div>
          <div className="font-bold text-sm text-ink-800 dark:text-ink-100">{it.title}</div>
          {it.body && <div className="mt-1.5 text-sm text-ink-600 dark:text-ink-300">{it.body}</div>}
        </li>
      ))}
    </ol>
  );
}
