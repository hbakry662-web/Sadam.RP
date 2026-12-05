import { NextRequest } from 'next/server';
import { query, run, setSetting } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { can, invalidatePermCache } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { apiError, json } from '@/lib/api';

export const dynamic = 'force-dynamic';

const EDITABLE_KEYS = [
  'institution_name', 'institution_tagline', 'institution_email', 'institution_phone', 'institution_address',
  'currency', 'timezone', 'academic_year', 'work_days', 'work_hours',
  'audio_policy_max_mb', 'audio_policy_types', 'audio_retention_days', 'audio_allow_download', 'audio_require_consent',
  'messaging_parent_teacher', 'messaging_teacher_student', 'messaging_admin_all',
  'alert_absence_threshold', 'alert_subscription_days', 'meeting_provider', 'default_meeting_url', 'demo_mode',
];

export async function PATCH(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'settings.manage')) return apiError('ليس لديك صلاحية لتعديل الإعدادات', 403);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;

  for (const [key, value] of Object.entries(b)) {
    if (key.startsWith('setting:')) {
      const k = key.slice(8);
      if (EDITABLE_KEYS.includes(k)) setSetting(k, String(value).slice(0, 500));
      continue;
    }
    if (key === 'alert_rule') {
      const r = value as Record<string, unknown>;
      const rid = Number(r.id);
      if (!rid) continue;
      run('UPDATE alert_rules SET name = COALESCE(?, name), severity = COALESCE(?, severity), config_json = COALESCE(?, config_json), cooldown_hours = COALESCE(?, cooldown_hours), enabled = COALESCE(?, enabled), action_hint = COALESCE(?, action_hint) WHERE id = ?',
        [r.name ? String(r.name) : null, r.severity ? String(r.severity) : null,
         r.config ? JSON.stringify(r.config) : null, isFinite(Number(r.cooldown_hours)) ? Number(r.cooldown_hours) : null,
         r.enabled != null ? (r.enabled ? 1 : 0) : null, r.action_hint ? String(r.action_hint) : null, rid]);
      continue;
    }
    if (key === 'role_permission') {
      const p = value as { role: string; perm: string; allow: boolean };
      if (p.role === 'super_admin') continue; // صلاحيات المدير العام كاملة دائمًا
      if (p.allow) run('INSERT OR IGNORE INTO role_permissions(role_key, permission_key) VALUES(?,?)', [p.role, p.perm]);
      else run('DELETE FROM role_permissions WHERE role_key = ? AND permission_key = ?', [p.role, p.perm]);
      invalidatePermCache();
      continue;
    }
    if (key === 'assessment_criteria') {
      const c = value as Record<string, unknown>;
      const cid = Number(c.id);
      if (!cid) continue;
      run('UPDATE assessment_criteria SET name = COALESCE(?, name), active = COALESCE(?, active) WHERE id = ?',
        [c.name ? String(c.name) : null, c.active != null ? (c.active ? 1 : 0) : null, cid]);
    }
  }
  audit(user, 'settings.update', 'settings', '0', Object.keys(b));
  return json({ ok: true });
}

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, 'settings.manage')) return apiError('ليس لديك صلاحية', 403);
  const { settings } = await import('@/lib/db');
  return json({ settings: settings(), alert_rules: query('SELECT * FROM alert_rules ORDER BY category, id'), role_permissions: query('SELECT * FROM role_permissions') });
}
