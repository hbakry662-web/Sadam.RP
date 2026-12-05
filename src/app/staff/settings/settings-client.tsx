'use client';
import { useState } from 'react';
import { Loader2, Save, ScanSearch } from 'lucide-react';
import { Tabs, Tab } from '@/components/client-ui';
import { Section, Badge } from '@/components/ui';
import { useToast } from '@/components/toast';
import { ALERT_CATEGORY, ALERT_SEVERITY, EXPENSE_CATEGORIES } from '@/lib/utils';

type Row = Record<string, unknown>;

export function SettingsClient({ settings, rules, rolePerms, criteria, roles, perms, initialTab }: {
  initialTab?: string;
  settings: Record<string, string>;
  rules: Row[];
  rolePerms: Array<{ role_key: string; permission_key: string }>;
  criteria: Array<{ id: number; name: string; active: number }>;
  roles: Array<{ key: string; label: string }>;
  perms: Array<{ key: string; name: string; category: string }>;
}) {
  const [values, setValues] = useState<Record<string, string>>(settings);
  const [busy, setBusy] = useState(false);
  const [ruleState, setRuleState] = useState<Record<string, Row>>(Object.fromEntries(rules.map((r) => [String(r.id), r])));
  const [permState, setPermState] = useState<Set<string>>(new Set(rolePerms.map((p) => `${p.role_key}:${p.permission_key}`)));
  const { push } = useToast();

  const saveSettings = async (keys: string[]) => {
    setBusy(true);
    try {
      const body: Record<string, string> = {};
      for (const k of keys) body[`setting:${k}`] = values[k] ?? '';
      const res = await fetch('/api/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تم حفظ الإعدادات');
    } finally { setBusy(false); }
  };

  const saveRule = async (id: number) => {
    setBusy(true);
    const r = ruleState[String(id)];
    let config = {};
    try { config = JSON.parse(String(r.config_json ?? '{}')); } catch {}
    try {
      const res = await fetch('/api/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ alert_rule: { id, name: r.name, severity: r.severity, config, cooldown_hours: Number(r.cooldown_hours), enabled: Number(r.enabled) === 1, action_hint: r.action_hint } }) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تم حفظ قاعدة التنبيه');
    } finally { setBusy(false); }
  };

  const togglePerm = async (role: string, perm: string) => {
    const key = `${role}:${perm}`;
    const allow = !permState.has(key);
    const next = new Set(permState);
    if (allow) next.add(key); else next.delete(key);
    setPermState(next);
    const res = await fetch('/api/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role_permission: { role, perm, allow } }) });
    const data = await res.json();
    if (!res.ok) { push('error', data.error); return; }
    push('success', allow ? 'تم منح الصلاحية' : 'تم سحب الصلاحية');
  };

  const scanAlerts = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/alerts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'scan' }) });
      const data = await res.json();
      if (res.ok) push('info', data.fired > 0 ? `فحص مكتمل — ${data.fired} تنبيهات جديدة` : 'لا تنبيهات جديدة');
    } finally { setBusy(false); }
  };

  const field = (key: string, label: string, type: 'text' | 'number' | 'textarea' | 'checkbox' = 'text', hint?: string) => (
    <div className={type === 'textarea' ? 'sm:col-span-2' : ''}>
      <label className="label">{label}</label>
      {type === 'textarea' ? (
        <textarea className="input" rows={2} value={values[key] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))} />
      ) : type === 'checkbox' ? (
        <select className="select" value={values[key] ?? '0'} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}>
          <option value="1">مفعّل</option>
          <option value="0">معطّل</option>
        </select>
      ) : (
        <input type={type} className="input" value={values[key] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))} />
      )}
      {hint && <p className="mt-1 text-[11px] text-ink-400">{hint}</p>}
    </div>
  );

  return (
    <Tabs tabs={[
      { key: 'institution', label: 'بيانات المؤسسة' }, { key: 'alerts', label: 'قواعد التنبيهات' },
      { key: 'permissions', label: 'مصفوفة الصلاحيات' }, { key: 'audio', label: 'سياسة التسجيلات' },
      { key: 'messaging', label: 'المراسلات' }, { key: 'criteria', label: 'معايير التقييم' },
    ]} initial={initialTab ?? 'institution'}>
      <Tab tabKey="institution">
        <Section title="بيانات المؤسسة والتفضيلات العامة" actions={
          <button className="btn-primary btn-sm" disabled={busy} onClick={() => void saveSettings(['institution_name', 'institution_tagline', 'institution_email', 'institution_phone', 'institution_address', 'currency', 'timezone', 'academic_year', 'work_hours'])}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} حفظ
          </button>
        }>
          <div className="grid sm:grid-cols-2 gap-4">
            {field('institution_name', 'اسم المؤسسة')}
            {field('institution_tagline', 'الشعار')}
            {field('institution_email', 'البريد الإلكتروني')}
            {field('institution_phone', 'الهاتف')}
            {field('institution_address', 'العنوان')}
            {field('currency', 'العملة', 'text', 'EGP للجنيه المصري (افتراضي)')}
            {field('timezone', 'المنطقة الزمنية', 'text', 'مثال: Africa/Cairo')}
            {field('academic_year', 'العام الدراسي')}
            {field('work_hours', 'أوقات العمل')}
          </div>
        </Section>
      </Tab>

      <Tab tabKey="alerts">
        <Section title="قواعد التنبيهات الذكية" actions={
          <div className="flex gap-2">
            <button className="btn-outline btn-sm" onClick={() => void scanAlerts()} disabled={busy}><ScanSearch size={14} /> فحص الآن</button>
          </div>
        }>
          <p className="text-xs text-ink-400 mb-4 leading-relaxed">
            عدّل عتبات كل قاعدة (مثل عدد مرات الغياب قبل التنبيه أو عدد الأيام قبل انتهاء الاشتراك)، ومدة التهدئة لمنع التكرار، ودرجة الأهمية، وتفعيل/إيقاف القاعدة.
            التنبيهات مبنية على بيانات فعلية من قاعدة البيانات ولا تعتمد على أي ذكاء اصطناعي.
          </p>
          <div className="space-y-3">
            {rules.map((r) => {
              const rr = ruleState[String(r.id)];
              if (!rr) return null;
              return (
                <div key={String(r.id)} className="rounded-xl border border-ink-100 dark:border-ink-700 p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <b className="text-sm">{String(rr.name)}</b>
                    <Badge tone="blue">{ALERT_CATEGORY[String(rr.category)]}</Badge>
                    <select className="select w-auto" value={String(rr.severity)} onChange={(e) => setRuleState((s) => ({ ...s, [String(r.id)]: { ...rr, severity: e.target.value } }))}>
                      {Object.entries(ALERT_SEVERITY).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    <label className="text-xs flex items-center gap-1">
                      <input type="checkbox" checked={Number(rr.enabled) === 1} onChange={(e) => setRuleState((s) => ({ ...s, [String(r.id)]: { ...rr, enabled: e.target.checked ? 1 : 0 } }))} />
                      مفعّلة
                    </label>
                    <label className="text-xs">تهدئة (ساعات):
                      <input type="number" className="input w-20 inline-block mx-1" value={Number(rr.cooldown_hours)} onChange={(e) => setRuleState((s) => ({ ...s, [String(r.id)]: { ...rr, cooldown_hours: e.target.value } }))} />
                    </label>
                    <button className="btn-outline btn-sm ms-auto" onClick={() => void saveRule(Number(r.id))} disabled={busy}><Save size={13} /> حفظ</button>
                  </div>
                  <p className="text-xs text-ink-400 mt-1">{String(rr.description)}</p>
                  <div className="mt-2 flex flex-wrap gap-3 items-center">
                    {Object.entries(JSON.parse(String(rr.config_json ?? '{}')) as Record<string, unknown>).map(([k, v]) => (
                      <label key={k} className="text-xs">عتبة {k}:
                        <input type="number" className="input w-20 inline-block mx-1" value={Number(v)} onChange={(e) => {
                          const cfg = JSON.parse(String(rr.config_json ?? '{}')); cfg[k] = Number(e.target.value);
                          setRuleState((s) => ({ ...s, [String(r.id)]: { ...rr, config_json: JSON.stringify(cfg) } }));
                        }} />
                      </label>
                    ))}
                    <span className="text-xs text-ink-400">الإجراء المقترح: {String(rr.action_hint ?? '—')}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      </Tab>

      <Tab tabKey="permissions">
        <Section title="مصفوفة الأدوار والصلاحيات" actions={
          <span className="text-xs text-ink-400">صلاحيات المدير العام كاملة دائمًا ولا يمكن تعديلها</span>
        }>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr>
                  <th className="th">الصلاحية</th>
                  {roles.map((r) => <th key={r.key} className="th text-center">{r.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {perms.map((p) => (
                  <tr key={p.key} className="table-row">
                    <td className="td"><b className="text-xs">{p.name}</b> <span className="text-[10px] text-ink-400 block">{p.category}</span></td>
                    {roles.map((r) => (
                      <td key={r.key} className="td text-center">
                        {r.key === 'super_admin' ? <span className="text-ok-600">✓✓</span> : (
                          <input type="checkbox" checked={permState.has(`${r.key}:${p.key}`)} onChange={() => void togglePerm(r.key, p.key)} />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </Tab>

      <Tab tabKey="audio">
        <Section title="سياسة أرشفة التسجيلات الصوتية" actions={
          <button className="btn-primary btn-sm" disabled={busy} onClick={() => void saveSettings(['audio_policy_max_mb', 'audio_retention_days', 'audio_allow_download', 'audio_require_consent', 'audio_policy_types'])}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} حفظ
          </button>
        }>
          <div className="grid sm:grid-cols-2 gap-4">
            {field('audio_policy_max_mb', 'أقصى حجم للتسجيل (ميجابايت)', 'number')}
            {field('audio_retention_days', 'مدة الاحتفاظ بالتسجيلات (يوم)', 'number', 'بعد انتهاء المدة تُعتبر التسجيلات مؤهلة للحذف الأرشيفي')}
            {field('audio_policy_types', 'أنواع الملفات المسموحة', 'textarea', 'أنواع MIME مفصولة بفواصل')}
            {field('audio_require_consent', 'اشتراط موافقة ولي الأمر على التسجيل', 'checkbox', 'للطلاب القُصّر — تفعيل التوافق مع سياسة الخصوصية')}
          </div>
          <p className="mt-3 text-xs text-ink-400">التسجيلات محمية: لا وصول مباشر للملفات، تُخدم فقط عبر نقطة مصرح بها لكل مستخدم وفق صلاحياته.</p>
        </Section>
      </Tab>

      <Tab tabKey="messaging">
        <Section title="سياسة المراسلات" actions={
          <button className="btn-primary btn-sm" disabled={busy} onClick={() => void saveSettings(['messaging_parent_teacher', 'messaging_teacher_student', 'messaging_admin_all'])}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} حفظ
          </button>
        }>
          <div className="grid sm:grid-cols-2 gap-4">
            {field('messaging_teacher_student', 'التواصل بين المعلم والطالب', 'checkbox')}
            {field('messaging_parent_teacher', 'التواصل بين ولي الأمر والمعلم', 'checkbox')}
            {field('messaging_admin_all', 'وصول الإدارة لجميع الأدوار', 'checkbox')}
          </div>
        </Section>
      </Tab>

      <Tab tabKey="criteria">
        <Section title="معايير التقييم الدوري">
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {criteria.map((c) => <li key={c.id} className="flex items-center justify-between py-2.5 text-sm">
              <span>{c.name}</span>
              <Badge tone={c.active ? 'green' : 'gray'}>{c.active ? 'مفعّل' : 'معطّل'}</Badge>
            </li>)}
          </ul>
        </Section>
      </Tab>
    </Tabs>
  );
}
