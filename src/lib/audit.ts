import { run } from './db';
import type { SessionUser } from './auth';

export function audit(user: SessionUser | { id: number; role: string } | null, action: string, entityType?: string, entityId?: string | number, details?: unknown) {
  try {
    run('INSERT INTO audit_logs(user_id, user_role, action, entity_type, entity_id, details) VALUES(?,?,?,?,?,?)', [
      user?.id ?? null, (user as SessionUser | null)?.role ?? null, action, entityType ?? null,
      entityId != null ? String(entityId) : null, details ? JSON.stringify(details) : null,
    ]);
  } catch (e) { console.error('audit failed', e); }
}

export function notify(userIds: number[], type: string, title: string, body?: string, link?: string, entityType?: string, entityId?: string | number) {
  if (!userIds.length) return;
  const seen = new Set<number>();
  for (const uid of userIds) {
    if (seen.has(uid)) continue;
    seen.add(uid);
    try {
      run('INSERT INTO notifications(user_id, type, title, body, link, entity_type, entity_id) VALUES(?,?,?,?,?,?,?)',
        [uid, type, title, body ?? '', link ?? '', entityType ?? null, entityId != null ? String(entityId) : null]);
    } catch (e) { console.error('notify failed', e); }
  }
}
