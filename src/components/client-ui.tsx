'use client';
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { X, Moon, Sun, AlertTriangle } from 'lucide-react';

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 no-print" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-ink-900/50 backdrop-blur-sm" onClick={onClose} />
      <div className={`modal-pop relative w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-surface dark:bg-ink-800 shadow-pop border border-ink-100 dark:border-ink-700`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-ink-100 dark:border-ink-700 bg-surface dark:bg-ink-800 px-5 py-4">
          <h3 className="font-bold text-ink-900 dark:text-ink-50">{title}</h3>
          <button onClick={onClose} className="btn-icon" aria-label="إغلاق"><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Confirm dialog ---------- */
const ConfirmCtx = createContext<(opts: { title: string; message?: string; danger?: boolean; confirmText?: string }) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<null | { opts: { title: string; message?: string; danger?: boolean; confirmText?: string }; resolve: (v: boolean) => void }>(null);
  const confirm = useCallback((opts: { title: string; message?: string; danger?: boolean; confirmText?: string }) =>
    new Promise<boolean>((resolve) => setState({ opts, resolve })), []);
  const done = (v: boolean) => { state?.resolve(v); setState(null); };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 no-print">
          <div className="absolute inset-0 bg-ink-900/50 backdrop-blur-sm" onClick={() => done(false)} />
          <div className="modal-pop relative max-w-sm w-full rounded-2xl bg-surface dark:bg-ink-800 p-6 shadow-pop">
            <div className={`mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl ${state.opts.danger ? 'bg-danger-50 text-danger-600' : 'bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300'}`}>
              <AlertTriangle size={22} />
            </div>
            <h3 className="text-center font-bold text-ink-900 dark:text-ink-50">{state.opts.title}</h3>
            {state.opts.message && <p className="mt-2 text-center text-sm text-ink-500 dark:text-ink-300">{state.opts.message}</p>}
            <div className="mt-5 flex gap-2">
              <button className="btn-outline flex-1" onClick={() => done(false)}>إلغاء</button>
              <button className={`flex-1 ${state.opts.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => done(true)}>{state.opts.confirmText ?? 'تأكيد'}</button>
            </div>
          </div>
        </div>
      )}
    </ConfirmCtx.Provider>
  );
}

/* ---------- Theme toggle ---------- */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains('dark')); }, []);
  return (
    <button
      className="btn-icon"
      aria-label="تبديل المظهر"
      onClick={() => {
        const next = !document.documentElement.classList.contains('dark');
        document.documentElement.classList.toggle('dark', next);
        localStorage.setItem('jeel-theme', next ? 'dark' : 'light');
        setDark(next);
      }}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

/* ---------- Tabs ---------- */
const TabCtx = createContext<{ active: string; setActive: (k: string) => void }>({ active: '', setActive: () => {} });
export function Tabs({ tabs, initial, children }: { tabs: Array<{ key: string; label: string }>; initial?: string; children: React.ReactNode }) {
  const [active, setActive] = useState(initial ?? tabs[0]?.key ?? '');
  return (
    <TabCtx.Provider value={{ active, setActive }}>
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-ink-100 dark:bg-ink-700/60 p-1 no-print mb-5" role="tablist">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={active === t.key} onClick={() => setActive(t.key)}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${active === t.key ? 'bg-surface dark:bg-ink-800 text-brand-700 dark:text-brand-300 shadow-soft' : 'text-ink-500 dark:text-ink-300 hover:text-ink-800 dark:hover:text-ink-100'}`}>
            {t.label}
          </button>
        ))}
      </div>
      {children}
    </TabCtx.Provider>
  );
}
export function Tab({ tabKey, children }: { tabKey: string; children: React.ReactNode }) {
  const { active } = useContext(TabCtx);
  return active === tabKey ? <div className="fade-in">{children}</div> : null;
}
