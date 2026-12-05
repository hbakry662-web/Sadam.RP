import { NextRequest } from 'next/server';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { RESOURCES, resourceId } from '@/server/resources';
import { json, apiError } from '@/lib/api';

export const dynamic = 'force-dynamic';

type P = { params: Promise<{ resource: string; id: string }> };

export async function PATCH(req: NextRequest, { params }: P) {
  const { resource, id } = await params;
  const def = RESOURCES[resource];
  if (!def) return apiError('مورد غير معروف', 404);
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, def.manage)) return apiError('ليس لديك صلاحية للتعديل', 403);
  if (!def.update) return apiError('التعديل غير مدعوم', 405);
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch {}
  try {
    await def.update({ user, body }, Number(id));
    return json({ ok: true });
  } catch (e) {
    return apiError(e instanceof Error ? e.message : 'فشل التعديل', 400);
  }
}

export async function DELETE(req: NextRequest, { params }: P) {
  const { resource, id } = await params;
  const def = RESOURCES[resource];
  if (!def) return apiError('مورد غير معروف', 404);
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, def.manage)) return apiError('ليس لديك صلاحية للحذف', 403);
  if (!def.remove) return apiError('الحذف غير مدعوم', 405);
  try {
    await def.remove({ user }, Number(id));
    return json({ ok: true });
  } catch (e) {
    return apiError(e instanceof Error ? e.message : 'فشل الحذف', 400);
  }
}
