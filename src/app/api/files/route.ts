import { NextRequest } from 'next/server';
import { run, setting } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { apiError, json } from '@/lib/api';
import { storeFile } from '@/lib/files';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) return apiError('لم يتم إرسال ملف');
  const kind = String(form.get('kind') ?? 'attachment').slice(0, 20);
  const maxMb = Number(setting('audio_policy_max_mb', '20'));
  if (file.size > maxMb * 1024 * 1024) return apiError(`حجم الملف يتجاوز الحد المسموح (${maxMb} ميجابايت)`, 413);
  try {
    const stored = await storeFile(file, kind, user.id);
    return json(stored, 201);
  } catch (e) {
    return apiError(e instanceof Error ? e.message : 'فشل حفظ الملف', 400);
  }
}
