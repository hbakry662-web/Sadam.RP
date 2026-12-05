'use client';
import { Tabs, Tab } from '@/components/client-ui';
import { Section, Badge, EmptyState, Progress, Timeline, KV } from '@/components/ui';
import { AudioPlayer } from '@/components/audio';
import { fmtDate, fmtDateShort, fmtMoney, gradeBadge, ATTENDANCE_STATUS, SUBMISSION_STATUS, EXAM_TYPES, ASSESS_PERIODS, SUB_PERIODS, PAY_METHODS } from '@/lib/utils';

type Row = Record<string, unknown>;

function surahLabel(n: number) { return `سورة رقم ${n}`; }
export function surahTitle(n: unknown) { return surahLabel(Number(n)); }

export function StudentProfileTabs({ sid, data }: { sid: number; data: {
  parents: Row[]; halaqat: Row[]; attendance: Row[]; attStats: { present: number; absent: number; total: number };
  plans: Row[]; revisions: Row[]; audio: Row[]; exams: Row[]; assessments: Row[]; assignments: Row[];
  invoices: Row[]; payments: Row[]; subscriptions: Row[]; certificates: Row[]; materials: Row[]; feedback: Row[]; schedule: Row[];
} }) {
  return (
    <Tabs tabs={[
      { key: 'halaqat', label: 'الحلقات والجدول' }, { key: 'plans', label: 'الحفظ والمراجعة' },
      { key: 'audio', label: 'التسميع' }, { key: 'exams', label: 'الاختبارات' }, { key: 'assess', label: 'التقييمات الدورية' },
      { key: 'assignments', label: 'الواجبات' }, { key: 'attendance', label: 'الحضور' },
      { key: 'finance', label: 'الاشتراكات والمالية' }, { key: 'certs', label: 'الشهادات' }, { key: 'more', label: 'ملاحظات والمحتوى' },
    ]}>
      <Tab tabKey="halaqat">
        <div className="space-y-4">
          <Section title="الحلقات المسجل بها">
            {data.halaqat.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {data.halaqat.map((h, i) => (
                  <li key={i} className="flex items-center justify-between py-3">
                    <div>
                      <div className="font-bold text-sm">{String(h.name)}</div>
                      <div className="text-xs text-ink-400">المعلم: {String(h.teacher_name ?? '—')} • تاريخ الانضمام: {fmtDateShort(String(h.joined_at))}</div>
                    </div>
                    <Badge tone={h.status === 'active' ? 'green' : 'gray'}>{h.status === 'active' ? 'نشط' : 'مغادر'}</Badge>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="الطالب غير مسجل في أي حلقة" />}
          </Section>
          <Section title="جدول الحصص القادمة">
            {data.schedule.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {data.schedule.map((c, i) => (
                  <li key={i} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="font-semibold">{String(c.title)}</span>
                    <span className="text-ink-400">{fmtDateShort(String(c.session_date))} — <span dir="ltr">{String(c.start_time).slice(0, 5)}</span></span>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="لا توجد حصص قادمة" />}
          </Section>
        </div>
      </Tab>

      <Tab tabKey="plans">
        <div className="space-y-4">
          <Section title="خطط الحفظ">
            {data.plans.length ? (
              <ul className="space-y-3">
                {data.plans.map((p, i) => (
                  <li key={i} className="rounded-xl border border-ink-100 dark:border-ink-700 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-sm">{surahTitle(p.surah)} — الآيات {String(p.from_ayah)} إلى {String(p.to_ayah)}</div>
                      <Badge tone={p.status === 'completed' ? 'green' : p.status === 'cancelled' ? 'gray' : 'blue'}>
                        {p.status === 'completed' ? 'مكتملة' : p.status === 'cancelled' ? 'ملغاة' : 'قيد التنفيذ'}
                      </Badge>
                    </div>
                    <div className="text-xs text-ink-400 mt-1">البداية: {fmtDateShort(String(p.start_date))} • المستهدف: {p.target_date ? fmtDateShort(String(p.target_date)) : '—'}</div>
                    <div className="mt-2 flex items-center gap-3">
                      <Progress value={Number(p.progress_percent)} />
                      <span className="text-xs font-bold shrink-0">{Number(p.progress_percent)}%</span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="لا توجد خطط حفظ" />}
          </Section>
          <Section title="سجلات المراجعة">
            {data.revisions.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {data.revisions.map((r, i) => (
                  <li key={i} className="flex items-center justify-between py-2.5 text-sm">
                    <div><b>{surahTitle(r.surah)}</b> <span className="text-xs text-ink-400">— {String(r.teacher_name ?? '—')}</span></div>
                    <div className="flex items-center gap-2">
                      <Badge tone={Number(r.mastery) >= 4 ? 'green' : Number(r.mastery) >= 3 ? 'gold' : 'red'}>إتقان {String(r.mastery)}/5</Badge>
                      <span className="text-xs text-ink-400">{fmtDateShort(String(r.last_date))}</span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="لا توجد سجلات مراجعة" />}
          </Section>
        </div>
      </Tab>

      <Tab tabKey="audio">
        <Section title="سجل التسميع والتسجيلات الصوتية">
          {data.audio.length ? (
            <ul className="space-y-3">
              {data.audio.map((a, i) => (
                <li key={i} className="rounded-xl border border-ink-100 dark:border-ink-700 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="font-bold text-sm">{surahTitle(a.surah)} (الآيات {String(a.from_ayah)}–{String(a.to_ayah)})</div>
                    <div className="flex items-center gap-2">
                      <Badge tone={a.status === 'approved' ? 'green' : a.status === 'retry' ? 'red' : a.status === 'reviewed' ? 'blue' : 'gold'}>{SUBMISSION_STATUS[String(a.status)]}</Badge>
                      <span className="text-xs text-ink-400">{fmtDateShort(String(a.created_at))}</span>
                    </div>
                  </div>
                  {a.file_id ? <AudioPlayer src={`/api/files/${a.file_id}`} /> : <p className="text-xs text-ink-400">بيانات تجريبية بدون ملف صوتي</p>}
                  {a.mistakes && <p className="mt-2 text-xs text-danger-600">أخطاء: {String(a.mistakes)}</p>}
                  {a.notes && <p className="mt-1 text-xs text-ink-500">{String(a.notes)}</p>}
                </li>
              ))}
            </ul>
          ) : <EmptyState title="لا توجد تسجيلات تسميع" hint="سيظهر هنا سجل التسميع بعد إرسال الطالب لتسجيلاته" />}
          {data.feedback.length > 0 && (
            <div className="mt-6">
              <h3 className="section-title mb-3">ملاحظات المعلمين</h3>
              <Timeline items={data.feedback.map((f) => ({ date: fmtDateShort(String(f.created_at)), title: `${String(f.teacher_name ?? 'المعلم')} — تقييم ${Number(f.rating ?? 0)}/5`, body: String(f.comment ?? f.mistakes ?? ''), tone: Number(f.rating) >= 4 ? 'green' : 'gold' }))} />
            </div>
          )}
        </Section>
      </Tab>

      <Tab tabKey="exams">
        <Section title="نتائج الاختبارات">
          {data.exams.length ? (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead><tr><th className="th">الاختبار</th><th className="th">النوع</th><th className="th">التاريخ</th><th className="th">الدرجة</th><th className="th">التقدير</th></tr></thead>
                <tbody>
                  {data.exams.map((e, i) => {
                    const g = gradeBadge(Number(e.score));
                    return (
                      <tr key={i} className="table-row">
                        <td className="td font-bold">{String(e.title)}</td>
                        <td className="td">{EXAM_TYPES[String(e.type)] ?? String(e.type)}</td>
                        <td className="td">{fmtDateShort(String(e.exam_date))}</td>
                        <td className="td">{Number(e.score)} / {String(e.max_score)}</td>
                        <td className="td"><span className={`badge ${g.cls}`}>{g.label}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <EmptyState title="لا توجد نتائج اختبارات" />}
        </Section>
      </Tab>

      <Tab tabKey="assess">
        <Section title="التقييمات الدورية — التطور عبر الزمن">
          {data.assessments.length >= 2 ? <AssessmentTrend rows={data.assessments} /> : null}
          {data.assessments.length ? (
            <div className="mt-4">
              <Timeline items={[...data.assessments].reverse().map((a) => ({
                date: `${fmtDateShort(String(a.period_start))} → ${fmtDateShort(String(a.period_end))}`,
                title: `${ASSESS_PERIODS[String(a.period_type)] ?? ''} — النتيجة ${Math.round(Number(a.overall_score))}%`,
                tone: Number(a.overall_score) >= 80 ? 'green' : Number(a.overall_score) >= 60 ? 'gold' : 'red',
                body: (
                  <div className="space-y-1 text-xs">
                    {a.strengths && <div><b className="text-ok-600">نقاط القوة:</b> {String(a.strengths)}</div>}
                    {a.weaknesses && <div><b className="text-danger-600">نقاط الضعف:</b> {String(a.weaknesses)}</div>}
                    {a.recommendations && <div><b>توصيات:</b> {String(a.recommendations)}</div>}
                    {a.next_goals && <div><b>أهداف الفترة القادمة:</b> {String(a.next_goals)}</div>}
                  </div>
                ),
              }))} />
            </div>
          ) : <EmptyState title="لا توجد تقييمات دورية بعد" />}
        </Section>
      </Tab>

      <Tab tabKey="assignments">
        <Section title="الواجبات">
          {data.assignments.length ? (
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {data.assignments.map((a, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <div className="font-bold text-sm">{String(a.title)}</div>
                    <div className="text-xs text-ink-400">التسليم: {a.due_date ? fmtDateShort(String(a.due_date)) : '—'} {a.feedback ? `• ملاحظة: ${String(a.feedback).slice(0, 50)}` : ''}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.score != null && <Badge tone={Number(a.score) >= 65 ? 'green' : 'red'}>الدرجة {String(a.score)}</Badge>}
                    <Badge tone={a.sub_status === 'graded' ? 'green' : a.sub_status ? 'blue' : 'gold'}>
                      {a.sub_status === 'graded' ? 'مصحح' : a.sub_status === 'late' ? 'متأخر' : a.sub_status ? 'مُسلّم' : 'بانتظار التسليم'}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="لا توجد واجبات" />}
        </Section>
      </Tab>

      <Tab tabKey="attendance">
        <Section title={`سجل الحضور (${data.attStats.total} حصة مسجلة)`}>
          {data.attendance.length ? (
            <ul className="divide-y divide-ink-100 dark:divide-ink-700">
              {data.attendance.map((a, i) => (
                <li key={i} className="flex items-center justify-between py-2.5 text-sm">
                  <div>{String(a.title)} <span className="text-xs text-ink-400">— {fmtDateShort(String(a.session_date))}</span></div>
                  <Badge tone={a.status === 'absent' ? 'red' : a.status === 'late' ? 'gold' : 'green'}>{ATTENDANCE_STATUS[String(a.status)]}</Badge>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="لا يوجد سجل حضور" />}
        </Section>
      </Tab>

      <Tab tabKey="finance">
        <div className="space-y-4">
          <Section title="الاشتراكات">
            {data.subscriptions.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {data.subscriptions.map((s, i) => (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div><b>{String(s.plan_name ?? 'باقة')}</b> <span className="text-xs text-ink-400">{fmtDateShort(String(s.start_date))} → {fmtDateShort(String(s.end_date))}</span></div>
                    <div className="flex items-center gap-2">
                      <span>{fmtMoney(Number(s.amount))}</span>
                      <Badge tone={s.status === 'active' ? 'green' : 'gray'}>{s.status === 'active' ? 'نشط' : 'منتهي'}</Badge>
                      <Badge tone={s.payment_status === 'paid' ? 'green' : s.payment_status === 'partial' ? 'gold' : 'red'}>
                        {s.payment_status === 'paid' ? 'مسدد' : s.payment_status === 'partial' ? 'جزئي' : 'غير مسدد'}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="لا توجد اشتراكات" />}
          </Section>
          <Section title="الفواتير">
            {data.invoices.length ? (
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead><tr><th className="th">الرقم</th><th className="th">التاريخ</th><th className="th">الإجمالي</th><th className="th">الحالة</th></tr></thead>
                  <tbody>
                    {data.invoices.map((v, i) => (
                      <tr key={i} className="table-row">
                        <td className="td font-mono text-xs" dir="ltr">{String(v.invoice_number)}</td>
                        <td className="td">{fmtDateShort(String(v.issue_date))}</td>
                        <td className="td">{fmtMoney(Number(v.total))}</td>
                        <td className="td"><Badge tone={v.status === 'paid' ? 'green' : v.status === 'partial' ? 'gold' : 'red'}>{v.status === 'paid' ? 'مسددة' : v.status === 'partial' ? 'جزئي' : 'غير مسددة'}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyState title="لا توجد فواتير" />}
          </Section>
          <Section title="المدفوعات">
            {data.payments.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {data.payments.map((p, i) => (
                  <li key={i} className="flex items-center justify-between py-2.5 text-sm">
                    <div><span dir="ltr" className="font-mono text-xs">{String(p.receipt_number)}</span> <span className="text-xs text-ink-400">{fmtDateShort(String(p.paid_at))} • {PAY_METHODS[String(p.method)]}</span></div>
                    <span className="badge-green">{fmtMoney(Number(p.amount))}</span>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="لا توجد مدفوعات" />}
          </Section>
        </div>
      </Tab>

      <Tab tabKey="certs">
        <Section title="الشهادات والإنجازات">
          {data.certificates.length ? (
            <ul className="grid sm:grid-cols-2 gap-3">
              {data.certificates.map((c, i) => (
                <li key={i} className="rounded-xl border border-gold-500/40 bg-gold-500/5 p-4">
                  <div className="font-bold text-sm text-gold-700 dark:text-gold-400">{String(c.title)}</div>
                  <div className="text-xs text-ink-500 mt-1">{String(c.achievement_summary ?? '')}</div>
                  <div className="text-xs text-ink-400 mt-2">صدرت: {fmtDate(String(c.issued_at))} • رقم: <span dir="ltr" className="font-mono">{String(c.certificate_number)}</span></div>
                  <a href={`/verify?code=${encodeURIComponent(String(c.code))}`} target="_blank" className="btn-outline btn-sm mt-3 no-print">رابط التحقق</a>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="لا توجد شهادات بعد" hint="تُصدر الشهادات بعد الاعتماد وفق شروط كل نوع" />}
        </Section>
      </Tab>

      <Tab tabKey="more">
        <div className="space-y-4">
          <Section title="المحتوى التعليمي المتاح">
            {data.materials.length ? (
              <ul className="divide-y divide-ink-100 dark:divide-ink-700">
                {data.materials.map((m, i) => (
                  <li key={i} className="flex items-center justify-between py-2.5 text-sm">
                    <div className="font-semibold">{String(m.title)}</div>
                    <Badge tone="blue">{String(m.type)}</Badge>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="لا يوجد محتوى" />}
          </Section>
          <Section title="بيانات ولي الأمر">
            {data.parents.length ? (
              <div className="grid sm:grid-cols-2 gap-3">
                {data.parents.map((p, i) => (
                  <div key={i} className="rounded-xl border border-ink-100 dark:border-ink-700 p-4">
                    <div className="font-bold text-sm">{String(p.name)} {Number(p.is_primary) ? <Badge tone="green">أساسي</Badge> : null}</div>
                    <div className="text-xs text-ink-400 mt-1">{String(p.relation ?? '')} • <span dir="ltr">{String(p.phone ?? '—')}</span></div>
                    <div className="text-xs text-ink-400" dir="ltr">{String(p.email ?? '')}</div>
                  </div>
                ))}
              </div>
            ) : <EmptyState title="لا يوجد ولي أمر مرتبط" />}
          </Section>
        </div>
      </Tab>
    </Tabs>
  );
}

function AssessmentTrend({ rows }: { rows: Row[] }) {
  // رسم تطور بسيط بأسهم مقارنة بين الفترات
  const sorted = [...rows].sort((a, b) => String(a.period_end).localeCompare(String(b.period_end)));
  const bars = sorted.map((a) => ({ name: fmtDateShort(String(a.period_end)), score: Math.round(Number(a.overall_score)) }));
  return (
    <div>
      <div className="flex items-end gap-3 h-40 border-b border-ink-100 dark:border-ink-700 pb-0 mb-2">
        {bars.map((b, i) => (
          <div key={i} className="flex-1 flex flex-col items-center justify-end h-full">
            <div className="text-xs font-bold text-ink-600 dark:text-ink-200 mb-1">{b.score}%</div>
            <div className={`w-full max-w-14 rounded-t-lg ${b.score >= 80 ? 'bg-brand-600' : b.score >= 60 ? 'bg-gold-500' : 'bg-danger-500'}`} style={{ height: `${Math.max(6, b.score)}%` }} />
          </div>
        ))}
      </div>
      <div className="flex gap-3">
        {bars.map((b, i) => <div key={i} className="flex-1 text-center text-[10px] text-ink-400">{b.name}</div>)}
      </div>
    </div>
  );
}
