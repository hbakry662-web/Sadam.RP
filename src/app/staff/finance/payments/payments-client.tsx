'use client';
import { useCallback, useEffect, useState } from 'react';
import { Printer, Loader2, RefreshCw } from 'lucide-react';
import { DataTable, type Column } from '@/components/data-table';
import { Modal } from '@/components/client-ui';
import { useToast } from '@/components/toast';
import { fmtDateShort, fmtMoney, PAY_METHODS, fmtDateTime } from '@/lib/utils';

type Row = Record<string, unknown>;

export function PaymentsClient() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [receipt, setReceipt] = useState<Row | null>(null);
  const { push } = useToast();
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/finance/payments');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.rows ?? []);
    } catch (e) { push('error', e instanceof Error ? e.message : 'فشل التحميل'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { void load(); }, [load]);

  const columns: Column<Row>[] = [
    { key: 'receipt_number', label: 'الإيصال', render: (r) => <span className="font-mono text-xs" dir="ltr">{String(r.receipt_number)}</span> },
    { key: 'student_name', label: 'الطالب', render: (r) => <b>{String(r.student_name)}</b> },
    { key: 'invoice_number', label: 'الفاتورة', hideOnMobile: true, render: (r) => r.invoice_number ? <span className="font-mono text-xs" dir="ltr">{String(r.invoice_number)}</span> : '—' },
    { key: 'amount', label: 'المبلغ', render: (r) => <b className="text-ok-600">{fmtMoney(Number(r.amount), String(r.currency ?? 'EGP'))}</b> },
    { key: 'method', label: 'الطريقة', render: (r) => PAY_METHODS[String(r.method)] ?? String(r.method) },
    { key: 'paid_at', label: 'التاريخ', render: (r) => fmtDateShort(String(r.paid_at)) },
    { key: 'received_by_name', label: 'المستلم', hideOnMobile: true, render: (r) => String(r.received_by_name ?? '—') },
  ];

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4 no-print">
        <button className="btn-outline btn-sm" onClick={() => void load()}><RefreshCw size={14} /></button>
      </div>
      {loading ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-700" size={28} /></div> : (
        <DataTable columns={columns} rows={rows} searchKeys={['receipt_number', 'student_name']} exportName="payments"
          emptyTitle="لا توجد مدفوعات" actions={(r) => (
            <button className="btn-icon !h-8 !w-8" title="عرض الإيصال وطباعته" onClick={() => setReceipt(r)}><Printer size={15} /></button>
          )} />
      )}
      <Modal open={!!receipt} onClose={() => setReceipt(null)} title="إيصال دفعة">
        {receipt && (
          <div className="text-center">
            <div id="receipt-print" className="border border-ink-200 dark:border-ink-600 rounded-2xl p-6 bg-white text-ink-900">
              <div className="text-lg font-extrabold">جيل القرآن — Jeel Al-Quran</div>
              <div className="text-xs text-ink-500 mb-4">«جيل يتلو القرآن، ويتعلمه، ويعمل به»</div>
              <hr className="border-ink-200" />
              <div className="mt-3 text-sm space-y-1.5 text-start">
                <div className="flex justify-between"><span>إيصال رقم:</span><b dir="ltr">{String(receipt.receipt_number)}</b></div>
                <div className="flex justify-between"><span>الطالب:</span><b>{String(receipt.student_name)}</b></div>
                {receipt.invoice_number && <div className="flex justify-between"><span>الفاتورة:</span><b dir="ltr">{String(receipt.invoice_number)}</b></div>}
                <div className="flex justify-between"><span>المبلغ:</span><b>{fmtMoney(Number(receipt.amount), String(receipt.currency ?? 'EGP'))}</b></div>
                <div className="flex justify-between"><span>طريقة الدفع:</span><b>{PAY_METHODS[String(receipt.method)] ?? ''}</b></div>
                <div className="flex justify-between"><span>التاريخ:</span><b>{fmtDateTime(String(receipt.paid_at))}</b></div>
                <div className="flex justify-between"><span>استلمها:</span><b>{String(receipt.received_by_name ?? '—')}</b></div>
              </div>
              <p className="mt-4 text-[10px] text-ink-400">هذا إيصال رسمي صادر من نظام جيل القرآن — يرجى الاحتفاظ به.</p>
            </div>
            <button className="btn-primary mt-4 no-print" onClick={() => window.print()}><Printer size={15} /> طباعة الإيصال</button>
          </div>
        )}
      </Modal>
    </>
  );
}
