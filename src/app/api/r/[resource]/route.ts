import { NextRequest } from 'next/server';
import { currentUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { RESOURCES } from '@/server/resources';
import { json, apiError } from '@/lib/api';

export const dynamic = 'force-dynamic';

type P = { params: Promise<{ resource: string }> };

export async function GET(req: NextRequest, { params }: P) {
  const { resource } = await params;
  const def = RESOURCES[resource];
  if (!def) return apiError('مورد غير معروف', 404);
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, def.view)) return apiError('ليس لديك صلاحية للعرض', 403);
  try {
    const { rows } = def.list({ user, url: new URL(req.url) });
    return json({ rows });
  } catch (e) {
    return apiError(e instanceof Error ? e.message : 'خطأ غير متوقع', 500);
  }
}

export async function POST(req: NextRequest, { params }: P) {
  const { resource } = await params;
  const def = RESOURCES[resource];
  if (!def) return apiError('مورد غير معروف', 404);
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  if (!can(user.role, def.manage)) return apiError('ليس لديك صلاحية للإضافة', 403);
  if (!def.create) return apiError('الإضافة غير مدعومة لهذا المورد', 405);
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch {}
  try {
    const id = await def.create({ user, body });
    return json({ id }, 201);
  } catch (e) {
    return apiError(e instanceof Error ? e.message : 'فشل الإنشاء', 400);
  }
}
