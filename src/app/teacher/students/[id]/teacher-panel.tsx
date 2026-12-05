'use client';
import { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { Modal } from '@/components/client-ui';
import { Section, Badge, EmptyState, Progress } from '@/components/ui';
import { useToast } from '@/components/toast';
import { fmtDateShort, ASSESS_PERIODS } from '@/lib/utils';

type Row = Record<string, unknown>;

export function StudentTeacherPanel({ sid, criteria, assessments, plans, revisions }: {
  sid: number; criteria: Array<{ id: number; name: string }>;
  assessments: Row[]; plans: Row[]; revisions: Row[];
}) {
  const [planOpen, setPlanOpen] = useState(false);
  const [assessOpen, setAssessOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scores, setScores] = useState<Record<string, string>>({});
  const { push } = useToast();

  const submitPlan = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch('/api/r/memorization_plans', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, student_id: sid }) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', 'تمت إضافة خطة الحفظ وإشعار الطالب');
      setPlanOpen(false);
      window.location.reload();
    } finally { setBusy(false); }
  };

  const submitAssessment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true);
    const fd = new FormData(e.currentTarget);
    const body: Record<string, unknown> = {
      student_id: sid,
      period_type: fd.get('period_type'),
      period_start: fd.get('period_start'),
      period_end: fd.get('period_end'),
      strengths: fd.get('strengths'),
      weaknesses: fd.get('weaknesses'),
      recommendations: fd.get('recommendations'),
      next_goals: fd.get('next_goals'),
      scores,
    };
    try {
      const res = await fetch('/api/assessments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { push('error', data.error); return; }
      push('success', `تم حفظ التقييم الدوري — النتيجة ${data.overall}% وأُشعر الطالب وولي الأمر`);
      setAssessOpen(false);
      window.location.reload();
    } finally { setBusy(false); }
  };

  return (
    <>
      <Section title="خطط الحفظ والمراجعة"
        actions={<button className="btn-primary btn-sm" onClick={() => setPlanOpen(true)}><Plus size={14} /> خطة جديدة</button>}>
        {plans.length ? (
          <ul className="space-y-3">
            {plans.map((p) => (
              <li key={String(p.id)} className="rounded-xl border border-ink-100 dark:border-ink-700 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-sm">سورة رقم {String(p.surah)} — الآيات {String(p.from_ayah)} إلى {String(p.to_ayah)}</div>
                  <Badge tone={p.status === 'completed' ? 'green' : p.status === 'cancelled' ? 'gray' : 'blue'}>{p.status === 'completed' ? 'مكتملة' : p.status === 'cancelled' ? 'ملغاة' : 'قيد التنفيذ'}</Badge>
                </div>
                <div className="text-xs text-ink-400 mt-1">{fmtDateShort(String(p.start_date))} → {p.target_date ? fmtDateShort(String(p.target_date)) : '—'}</div>
                <div className="mt-2 flex items-center gap-3">
                  <Progress value={Number(p.progress_percent)} />
                  <span className="text-xs font-bold shrink-0">{Number(p.progress_percent)}%</span>
                </div>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="لا توجد خطط حفظ" hint="أضف خطة حفظ لهذا الطالب" />}
        {revisions.length > 0 && (
          <div className="mt-4">
            <h3 className="section-title mb-2">مراجعات حديثة</h3>
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {revisions.slice(0, 5).map((r) => (
                <li key={String(r.id)} className="flex items-center justify-between py-2 text-sm">
                  <span>سورة رقم {String(r.surah)} — {fmtDateShort(String(r.last_date))}</span>
                  <Badge tone={Number(r.mastery) >= 4 ? 'green' : 'gold'}>إتقان {String(r.mastery)}/5</Badge>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>

      <Section title="التقييمات الدورية" actions={<button className="btn-primary btn-sm" onClick={() => setAssessOpen(true)}><Plus size={14} /> تقييم جديد</button>}>
        {assessments.length ? (
          <ul className="divide-y divide-ink-100 dark:divide-ink-700">
            {assessments.map((a) => (
              <li key={String(a.id)} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <b className="text-sm">{ASSESS_PERIODS[String(a.period_type)]}</b>
                  <span className="text-xs text-ink-400"> {fmtDateShort(String(a.period_start))} → {fmtDateShort(String(a.period_end))}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Progress value={Number(a.overall_score)} tone={Number(a.overall_score) >= 80 ? 'green' : Number(a.overall_score) >= 60 ? 'gold' : 'red'} />
                  <b className="text-xs">{Math.round(Number(a.overall_score))}%</b>
                  <Badge tone={a.status === 'reviewed' ? 'green' : 'gold'}>{a.status === 'reviewed' ? 'معتمد' : 'بانتظار الاعتماد'}</Badge>
                </div>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="لا توجد تقييمات" hint="أضف أول تقييم دوري للطالب" />}
      </Section>

      {/* خطة حفظ جديدة */}
      <Modal open={planOpen} onClose={() => setPlanOpen(false)} title="خطة حفظ جديدة">
        <form onSubmit={submitPlan} className="grid grid-cols-2 gap-4">
          <div><label className="label">رقم السورة *</label><input name="surah" type="number" min="1" max="114" className="input" required defaultValue="67" /></div>
          <div><label className="label">من آية *</label><input name="from_ayah" type="number" min="1" className="input" required defaultValue="1" /></div>
          <div><label className="label">إلى آية *</label><input name="to_ayah" type="number" min="1" className="input" required defaultValue="30" /></div>
          <div><label className="label">نسبة الإنجاز %</label><input name="progress_percent" type="number" min="0" max="100" className="input" defaultValue="0" /></div>
          <div><label className="label">تاريخ البداية</label><input name="start_date" type="date" className="input" /></div>
          <div><label className="label">التاريخ المستهدف</label><input name="target_date" type="date" className="input" /></div>
          <div className="col-span-2"><label className="label">ملاحظات</label><textarea name="notes" className="input" rows={2} /></div>
          <div className="col-span-2 flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setPlanOpen(false)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} حفظ الخطة</button>
          </div>
        </form>
      </Modal>

      {/* تقييم دوري جديد */}
      <Modal open={assessOpen} onClose={() => setAssessOpen(false)} title="تقييم دوري جديد" wide>
        <form onSubmit={submitAssessment} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div><label className="label">نوع الفترة</label>
              <select name="period_type" className="select">{Object.entries(ASSESS_PERIODS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </div>
            <div><label className="label">من</label><input name="period_start" type="date" className="input" /></div>
            <div><label className="label">إلى</label><input name="period_end" type="date" className="input" /></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {criteria.map((c) => (
              <div key={c.id}>
                <label className="label">{c.name}</label>
                <select className="select" value={scores[c.id] ?? ''} onChange={(e) => setScores((s) => ({ ...s, [c.id]: e.target.value }))} required>
                  <option value="">—</option>
                  <option value="1">1 — ضعيف</option>
                  <option value="2">2</option>
                  <option value="3">3 — متوسط</option>
                  <option value="4">4</option>
                  <option value="5">5 — ممتاز</option>
                </select>
              </div>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">نقاط القوة</label><textarea name="strengths" className="input" rows={2} /></div>
            <div><label className="label">نقاط الضعف</label><textarea name="weaknesses" className="input" rows={2} /></div>
            <div><label className="label">التوصيات</label><textarea name="recommendations" className="input" rows={2} /></div>
            <div><label className="label">أهداف الفترة القادمة</label><textarea name="next_goals" className="input" rows={2} /></div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setAssessOpen(false)}>إلغاء</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} حفظ التقييم</button>
          </div>
          <p className="text-xs text-ink-400">التقييم تفصيلي حسب المعايير، وتُرسل النتيجة للطالب وولي الأمر، ويقوم المشرف الأكاديمي بمراجعتها.</p>
        </form>
      </Modal>
    </>
  );
}
