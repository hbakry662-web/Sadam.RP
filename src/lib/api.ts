import { NextResponse } from 'next/server';
import { currentUser, type SessionUser } from './auth';
import { can, type Perm, type Role } from './rbac';

export function json(data: unknown, status = 200) {
  return NextResponse.json(data as Record<string, unknown>, { status });
}
export function apiError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function requireUser(): Promise<SessionUser | null> {
  return await currentUser();
}

export async function requirePerm(perm: Perm): Promise<SessionUser | NextResponse> {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح — يرجى تسجيل الدخول', 401);
  if (!can(user.role, perm)) return apiError('ليس لديك صلاحية لتنفيذ هذا الإجراء', 403);
  return user;
}

export function isResponse(x: unknown): x is NextResponse {
  return x instanceof NextResponse;
}

/** نطاق البيانات حسب الفرع: يقيّد استعلامات الموظفين بمدير الفرع */
export function branchScope(user: SessionUser): { branchId: number | null; scoped: boolean } {
  if (user.role === 'branch_manager' && user.branch_id) return { branchId: user.branch_id, scoped: true };
  return { branchId: null, scoped: false };
}

export function parsePage(url: URL): { page: number; per: number; offset: number } {
  const page = Math.max(1, Number(url.searchParams.get('page') || 1));
  const per = Math.min(100, Math.max(5, Number(url.searchParams.get('per') || 20)));
  return { page, per, offset: (page - 1) * per };
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try { return (await req.json()) as T; } catch { return null; }
}
