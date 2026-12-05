import { query, setting } from '@/lib/db';
import { ApplyForm } from './apply-form';

export const dynamic = 'force-dynamic';

export default async function ApplyPage() {
  const branches = query<{ id: number; name: string }>("SELECT id, name FROM branches WHERE status='active' ORDER BY id");
  const levels = query<{ id: number; name: string }>("SELECT id, name FROM levels ORDER BY order_index");
  const name = setting('institution_name', 'جيل القرآن');
  return (
    <div className="min-h-screen bg-ink-50 dark:bg-ink-900 py-10 px-4">
      <div className="max-w-2xl mx-auto fade-in">
        <div className="text-center mb-8">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-700 text-gold-400 text-2xl font-black shadow-pop">ق</span>
          <h1 className="mt-4 text-2xl font-extrabold text-ink-900 dark:text-ink-50">تقديم طلب تسجيل — {name}</h1>
          <p className="text-sm text-ink-500 dark:text-ink-300 mt-2 max-w-lg mx-auto leading-relaxed">
            عبّئ البيانات التالية وسيتواصل معك قسم القبول لتدبير المقابلة والاختبار المبدئي. جميع البيانات محفوظة في قاعدة بيانات المؤسسة.
          </p>
        </div>
        <ApplyForm branches={branches} levels={levels} />
      </div>
    </div>
  );
}
