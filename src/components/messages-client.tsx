'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Loader2, Plus, MessageSquare } from 'lucide-react';
import { Modal } from './client-ui';
import { useToast } from './toast';
import { Avatar, Badge, EmptyState } from './ui';
import { ROLE_LABEL } from '@/lib/rbac-labels';
import { fmtDateTime } from '@/lib/utils';

type Contact = { id: number; name: string; role: string };
type Conv = { id: number; name: string; role: string; last_message: string; last_at: string; unread: number };
type Msg = { id: number; sender_id: number; body: string; created_at: string; sender_name: string };

export function MessagesClient({ meId }: { meId: number }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [convs, setConvs] = useState<Conv[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const { push } = useToast();
  const bottom = useRef<HTMLDivElement>(null);

  const loadConvs = useCallback(async () => {
    try {
      const res = await fetch('/api/messages/conversations');
      const data = await res.json();
      if (res.ok) setConvs(data.rows ?? []);
    } catch { /* تجاهل أخطاء التحديث الخلفي */ }
    setLoading(false);
  }, []);
  const loadContacts = useCallback(async () => {
    const res = await fetch('/api/messages');
    const data = await res.json();
    if (res.ok) setContacts(data.rows ?? []);
  }, []);

  useEffect(() => { void loadContacts(); void loadConvs(); }, [loadConvs, loadContacts]);
  const refreshTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    refreshTimer.current = setInterval(() => { void loadConvs(); }, 20000);
    return () => { if (refreshTimer.current) clearInterval(refreshTimer.current); };
  }, [loadConvs]);

  const openConv = async (id: number) => {
    setActive(id);
    const res = await fetch(`/api/messages/${id}`);
    const data = await res.json();
    if (res.ok) {
      setMsgs(data.rows ?? []);
      setTimeout(() => bottom.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    }
    void loadConvs();
  };

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim() || !active) return;
    const body = text;
    setText('');
    const res = await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversation_id: active, body }) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); setText(body); return; }
    void openConv(active);
    void loadConvs();
  };

  const startNew = async (to: number) => {
    const res = await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to, body: '👋' }) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); return; }
    setNewOpen(false);
    await loadConvs();
    setActive(data.conversation_id);
  };

  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <div className="lg:col-span-1 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="section-title"><MessageSquare size={17} className="text-brand-700" /> المحادثات</h2>
          <button className="btn-primary btn-sm" onClick={() => setNewOpen(true)}><Plus size={14} /> محادثة جديدة</button>
        </div>
        <div className="rounded-2xl border border-ink-100 dark:border-ink-700 divide-y divide-ink-100 dark:divide-ink-700 max-h-[60vh] overflow-y-auto">
          {loading ? <div className="flex justify-center py-10"><Loader2 className="animate-spin text-brand-700" size={22} /></div> :
            convs.length ? convs.map((c) => (
              <button key={c.id} onClick={() => void openConv(c.id)} className={`w-full text-start flex items-center gap-3 p-3 hover:bg-ink-50 dark:hover:bg-ink-700/50 transition ${active === c.id ? 'bg-brand-50 dark:bg-brand-900/30' : ''}`}>
                <Avatar name={c.name} size={8} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm truncate">{c.name}</span>
                    {c.unread > 0 && <span className="badge-red !px-1.5 !py-0 text-[10px]">{c.unread}</span>}
                  </div>
                  <div className="text-xs text-ink-400 truncate">{String(c.last_message ?? '')}</div>
                </div>
                <span className="text-[10px] text-ink-400 whitespace-nowrap">{c.last_at ? fmtDateTime(c.last_at).slice(-6) : ''}</span>
              </button>
            )) : <div className="p-6 text-center text-sm text-ink-400">لا توجد محادثات — ابدأ محادثة جديدة</div>}
        </div>
      </div>

      <div className="lg:col-span-2 card !p-0 flex flex-col min-h-[60vh]">
        {active ? (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {msgs.map((m) => (
                <div key={m.id} className={`flex ${m.sender_id === meId ? 'justify-start flex-row-reverse' : 'justify-start'}`}>
                  <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${m.sender_id === meId ? 'bg-brand-700 text-white' : 'bg-ink-100 dark:bg-ink-700 text-ink-800 dark:text-ink-100'}`}>
                    {m.sender_id !== meId && <div className="text-[10px] font-bold opacity-60 mb-0.5">{m.sender_name}</div>}
                    <div className="whitespace-pre-wrap break-words">{m.body}</div>
                    <div className={`text-[10px] mt-1 ${m.sender_id === meId ? 'text-white/60' : 'text-ink-400'}`}>{fmtDateTime(m.created_at)}</div>
                  </div>
                </div>
              ))}
              <div ref={bottom} />
            </div>
            <form onSubmit={send} className="border-t border-ink-100 dark:border-ink-700 p-3 flex gap-2">
              <input className="input flex-1" placeholder="اكتب رسالتك..." value={text} onChange={(e) => setText(e.target.value)} />
              <button className="btn-primary shrink-0" disabled={!text.trim()}><Send size={16} /></button>
            </form>
          </>
        ) : (
          <EmptyState icon={<MessageSquare size={24} />} title="اختر محادثة أو ابدأ محادثة جديدة" hint="التواصل متاح وفق صلاحيات كل دور وسياسة المراسلات المفعلة في النظام" />
        )}
      </div>

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="محادثة جديدة">
        <div className="max-h-[50vh] overflow-y-auto space-y-1">
          {contacts.map((c) => (
            <button key={c.id} onClick={() => void startNew(c.id)} className="w-full flex items-center gap-3 rounded-xl border border-ink-100 dark:border-ink-700 p-3 text-start hover:bg-ink-50 dark:hover:bg-ink-700/50">
              <Avatar name={c.name} size={8} />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-sm truncate">{c.name}</div>
                <Badge tone="blue">{ROLE_LABEL[c.role] ?? c.role}</Badge>
              </div>
            </button>
          ))}
          {!contacts.length && <p className="py-6 text-center text-sm text-ink-400">لا توجد جهات اتصال مسموحة وفق سياسة المراسلات</p>}
        </div>
      </Modal>
    </div>
  );
}
