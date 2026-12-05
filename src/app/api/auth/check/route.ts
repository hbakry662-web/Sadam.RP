import { currentUser } from '@/lib/auth';
import { json } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** فحص سريع: هل جلسة الكوكيز نشطة؟ يستخدمه نموذج الدخول لاكتشاف حجب الكوكيز داخل iframe المعاينة */
export async function GET() {
  const user = await currentUser();
  return json({ authed: !!user, role: user?.role ?? null });
}
