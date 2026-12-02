import React, { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../lib/api-client';
import { BidarDealItem, BidarProduct, EspoListResponse } from '../../../types/espocrm';
import { formatIranCurrency, toPersianDigits } from '../../../lib/iran-format';

type Props = { dealId: string; dealName: string; dealAmount?: number; customerDiscountPercent?: number };
type InvoiceResult = { id: string; total: number; name?: string; documentType?: string; status?: string; number?: number; numberLabel?: string };
type InstallmentResult = { list: Array<{ id: string; amount: number; dueDate: string }>; total: number };
type InvoiceList = EspoListResponse<InvoiceResult>;
type Installment = { id: string; name: string; amount: number; dueDate: string; status: string; paymentUrl?: string };
type InstallmentSummary = { total: number; paid: number; remaining: number };
type PaymentTransaction = { id: string; name: string; amount: number; status: string; referenceId?: string; paymentUrl?: string };
type InvoicePrintSettings = { bordered?: boolean; orientation?: 'portrait' | 'landscape'; numberPrefix?: string; nextNumber?: number };
type InvoiceTemplate = { id: string; name: string; documentType?: 'Invoice' | 'Proforma'; accentColor?: string; fontFamily?: string; logoUrl?: string; sealUrl?: string; columns?: string[] };

export const InvoicePanel: React.FC<Props> = ({ dealId, dealName, dealAmount = 0, customerDiscountPercent = 0 }) => {
  const queryClient = useQueryClient();
  const [globalDiscount, setGlobalDiscount] = useState(0);
  const [taxPercent, setTaxPercent] = useState(0);
  const [result, setResult] = useState<InvoiceResult | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [installmentCount, setInstallmentCount] = useState(3);
  const [intervalDays, setIntervalDays] = useState(30);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [schedule, setSchedule] = useState<InstallmentResult | null>(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [installmentDrafts, setInstallmentDrafts] = useState<Record<string, { amount: string; dueDate: string }>>({});
  const [savedInstallmentId, setSavedInstallmentId] = useState<string | null>(null);
  const [paymentUrlByInstallment, setPaymentUrlByInstallment] = useState<Record<string, string>>({});
  const [invoicePaymentUrl, setInvoicePaymentUrl] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState(() => {
    try { return window.localStorage.getItem(`bidar.invoiceTemplate.${dealId}`) || ''; } catch { return ''; }
  });
  const [stock, setStock] = useState<Record<string, { status: string; quantity: number | null }>>({});
  const [stockLoading, setStockLoading] = useState<string | null>(null);
  const itemsQuery = useQuery<EspoListResponse<BidarDealItem>>({
    queryKey: ['dealItems', dealId],
    queryFn: () => apiClient.get(`/BidarDealItem?where[0][type]=equals&where[0][attribute]=opportunityId&where[0][value]=${encodeURIComponent(dealId)}&maxSize=100`),
  });
  const invoicesQuery = useQuery<InvoiceList>({
    queryKey: ['dealInvoices', dealId],
    queryFn: () => apiClient.get(`/BidarInvoiceDocument?where[0][type]=equals&where[0][attribute]=opportunityId&where[0][value]=${encodeURIComponent(dealId)}&maxSize=100`),
  });
  const installmentsQuery = useQuery<EspoListResponse<Installment>>({
    queryKey: ['invoiceInstallments', selectedInvoiceId],
    enabled: Boolean(selectedInvoiceId),
    queryFn: () => apiClient.get(`/BidarPaymentInstallment?where[0][type]=equals&where[0][attribute]=invoiceDocumentId&where[0][value]=${encodeURIComponent(selectedInvoiceId || '')}&maxSize=120`),
  });
  const installmentSummaryQuery = useQuery<InstallmentSummary>({
    queryKey: ['invoiceInstallmentSummary', selectedInvoiceId],
    enabled: Boolean(selectedInvoiceId),
    queryFn: () => apiClient.get(`/BidarInvoiceDocument/${encodeURIComponent(selectedInvoiceId || '')}/installment-summary`),
  });
  const transactionQuery = useQuery<EspoListResponse<PaymentTransaction>>({
    queryKey: ['dealPaymentTransactions', dealId],
    queryFn: () => apiClient.get(`/BidarPaymentTransaction?where[0][type]=equals&where[0][attribute]=opportunityId&where[0][value]=${encodeURIComponent(dealId)}&maxSize=100`),
  });
  const printSettingsQuery = useQuery<InvoicePrintSettings>({ queryKey: ['invoicePrintSettings'], queryFn: () => apiClient.get('/BidarInvoiceTemplate/printSettings') });
  const invoiceTemplateQuery = useQuery<EspoListResponse<InvoiceTemplate>>({ queryKey: ['invoiceTemplates'], queryFn: () => apiClient.get('/BidarInvoiceTemplate?maxSize=20') });
  const printSettings = printSettingsQuery.data || {};
  const templateType = result?.documentType || 'Proforma';
  const matchingTemplates = (invoiceTemplateQuery.data?.list || []).filter((template) => !template.documentType || template.documentType === templateType);
  const invoiceTemplate = matchingTemplates.find((template) => template.id === selectedTemplateId) || matchingTemplates[0];
  React.useEffect(() => {
    if (invoiceTemplate?.id && invoiceTemplate.id !== selectedTemplateId) setSelectedTemplateId(invoiceTemplate.id);
  }, [invoiceTemplate?.id, selectedTemplateId]);
  React.useEffect(() => {
    if (!selectedTemplateId) return;
    try { window.localStorage.setItem(`bidar.invoiceTemplate.${dealId}`, selectedTemplateId); } catch { /* Storage may be unavailable in private contexts. */ }
  }, [dealId, selectedTemplateId]);
  const itemSubtotal = useMemo(() => (itemsQuery.data?.list || []).reduce((sum, item) => sum + Number(item.lineTotal || 0), 0), [itemsQuery.data]);
  const subtotal = itemSubtotal || dealAmount;
  const discounted = Math.max(0, subtotal - Math.round(subtotal * customerDiscountPercent / 100) - globalDiscount);
  const total = discounted + Math.round(discounted * taxPercent / 100);

  const checkStock = async (item: BidarDealItem) => {
    if (!item.productId) return;
    setStockLoading(item.id);
    try {
      const product = await apiClient.get<BidarProduct>(`/BidarProduct/${encodeURIComponent(item.productId)}`);
      if (!product.sku) throw new Error('برای این محصول SKU تعریف نشده است.');
      const result = await apiClient.get<{ status: string; quantity: number | null }>(`/BidarSepidar/stock/${encodeURIComponent(product.sku)}`);
      setStock((current) => ({ ...current, [item.id]: result }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'استعلام موجودی ناموفق بود.'); }
    finally { setStockLoading(null); }
  };

  const createInvoice = async () => {
    setSaving(true); setError(''); setResult(null);
    try {
      const response = await apiClient.post<InvoiceResult>('/BidarInvoiceDocument/create', {
        opportunityId: dealId, name: dealName, subtotal, globalDiscount,
        customerDiscountPercent, taxPercent,
      });
      setResult(response);
      setSelectedInvoiceId(response.id);
      await queryClient.invalidateQueries({ queryKey: ['dealInvoices', dealId] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ساخت پیش‌فاکتور ناموفق بود.');
    } finally { setSaving(false); }
  };

  const createSchedule = async () => {
    if (!result) return;
    setSaving(true); setError('');
    try {
      const response = await apiClient.post<InstallmentResult>('/BidarPaymentInstallment/schedule', {
        invoiceDocumentId: result.id, installmentCount, intervalDays, startDate,
      });
      setSchedule(response);
      await queryClient.invalidateQueries({ queryKey: ['invoiceInstallments', result.id] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ساخت برنامه اقساط ناموفق بود.');
    } finally { setSaving(false); }
  };

  return <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900" dir="rtl">
    <h2 className="font-bold">فاکتور و پیش‌فاکتور</h2>
    <p className="text-sm text-slate-500">جمع ردیف‌ها: {formatIranCurrency(subtotal)}</p>
    {(itemsQuery.data?.list || []).some((item) => item.productId) && <div className="space-y-2 rounded-lg border p-3"><h3 className="text-sm font-semibold">موجودی انبار سپیدار / دشت</h3>{(itemsQuery.data?.list || []).filter((item) => item.productId).map((item) => { const state = stock[item.id]; return <div key={item.id} className="flex items-center justify-between gap-2 text-sm"><span>{item.productName || item.name}</span><div className="flex items-center gap-2">{state && <span aria-label={state.status === 'available' ? 'موجود' : state.status === 'low' ? 'موجودی کم' : 'عدم تطابق SKU'} className={`h-3 w-3 rounded-full ${state.status === 'available' ? 'bg-emerald-500' : state.status === 'low' ? 'bg-amber-400' : 'bg-rose-500'}`} />}{state && <span>{state.quantity === null ? 'SKU نامنطبق' : `${toPersianDigits(state.quantity)} عدد`}</span>}<button type="button" disabled={stockLoading === item.id} onClick={() => void checkStock(item)} className="rounded border px-2 py-1 text-xs">{stockLoading === item.id ? 'در حال استعلام…' : 'استعلام موجودی'}</button></div></div>; })}</div>}
    {customerDiscountPercent > 0 && <p className="text-xs text-slate-500">تخفیف مشتری: {toPersianDigits(customerDiscountPercent)}٪</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-xs">تخفیف کل<input aria-label="تخفیف کل" type="number" min="0" max={subtotal} value={globalDiscount} onChange={(event) => setGlobalDiscount(Math.max(0, Number(event.target.value)))} className="w-full rounded-lg border p-2" /></label>
      <label className="space-y-1 text-xs">مالیات (درصد)<input aria-label="مالیات (درصد)" type="number" min="0" max="100" value={taxPercent} onChange={(event) => setTaxPercent(Math.min(100, Math.max(0, Number(event.target.value))))} className="w-full rounded-lg border p-2" /></label>
    </div>
    <p className="font-semibold">مبلغ نهایی: {formatIranCurrency(total)}</p>
    {(invoicesQuery.data?.list || []).length > 0 && <div className="space-y-2 rounded-lg border p-3">
      <h3 className="text-sm font-semibold">فاکتورها / پیش‌فاکتورها</h3>
      <ul className="divide-y">{invoicesQuery.data?.list.map((invoice) => <li key={invoice.id} className="flex items-center justify-between gap-3 py-2 text-sm">
        <span>{invoice.numberLabel && <strong className="me-2">{invoice.numberLabel}</strong>}{invoice.name || 'پیش‌فاکتور'} · {invoice.documentType === 'Invoice' ? 'فاکتور' : 'پیش‌فاکتور'} · {formatIranCurrency(invoice.total)}</span>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={() => { setResult(invoice); setSelectedInvoiceId(invoice.id); setSchedule(null); setInstallmentDrafts({}); setSavedInstallmentId(null); }} className="rounded border px-2 py-1">انتخاب فاکتور</button>
          <button type="button" disabled={saving} onClick={async () => { setSaving(true); setError(''); try { const copy = await apiClient.post<InvoiceResult>(`/BidarInvoiceDocument/${encodeURIComponent(invoice.id)}/clone`, {}); setResult(copy); setSelectedInvoiceId(copy.id); await queryClient.invalidateQueries({ queryKey: ['dealInvoices', dealId] }); } catch (cause) { setError(cause instanceof Error ? cause.message : 'ایجاد پیش‌فاکتور مشابه ناموفق بود.'); } finally { setSaving(false); } }} className="rounded border px-2 py-1">ایجاد مشابه</button>
          {invoice.documentType !== 'Invoice' && <button type="button" disabled={saving} onClick={async () => { setSaving(true); setError(''); try { const converted = await apiClient.post<InvoiceResult>(`/BidarInvoiceDocument/${encodeURIComponent(invoice.id)}/convert`, {}); setResult(converted); setSelectedInvoiceId(converted.id); await queryClient.invalidateQueries({ queryKey: ['dealInvoices', dealId] }); } catch (cause) { setError(cause instanceof Error ? cause.message : 'تبدیل پیش‌فاکتور ناموفق بود.'); } finally { setSaving(false); } }} className="rounded border px-2 py-1">تبدیل به فاکتور</button>}
          {invoice.status !== 'Paid' && <button type="button" disabled={saving} onClick={async () => { if (!window.confirm('حذف این سند و آزادسازی شماره آن انجام شود؟')) return; try { await apiClient.delete(`/BidarInvoiceDocument/${encodeURIComponent(invoice.id)}`); await queryClient.invalidateQueries({ queryKey: ['dealInvoices', dealId] }); if (selectedInvoiceId === invoice.id) { setSelectedInvoiceId(null); setResult(null); } } catch (cause) { setError(cause instanceof Error ? cause.message : 'حذف سند ناموفق بود؛ اسناد دارای سابقه پرداخت قابل حذف نیستند.'); } }} className="rounded border border-rose-300 px-2 py-1 text-rose-700">حذف سند</button>}</div>
      </li>)}</ul>
    </div>}
    <button type="button" disabled={saving || subtotal <= 0} onClick={() => void createInvoice()} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'در حال ذخیره…' : 'ایجاد پیش‌فاکتور'}</button>
    {result && <p role="status" className="text-sm text-emerald-700">پیش‌فاکتور ثبت شد. مبلغ: {formatIranCurrency(result.total)}</p>}
    {result && <>
      {matchingTemplates.length > 0 && <label className="no-print flex items-center gap-2 text-sm">قالب چاپ<select aria-label="قالب چاپ فاکتور" value={invoiceTemplate?.id || ''} onChange={(event) => setSelectedTemplateId(event.target.value)} className="rounded border p-2">{matchingTemplates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select></label>}
      <button type="button" onClick={async () => { try { const payment = await apiClient.post<{ url: string }>(`/BidarInvoiceDocument/${encodeURIComponent(result.id)}/payment-link`, {}); setInvoicePaymentUrl(payment.url); setError(''); await queryClient.invalidateQueries({ queryKey: ['dealPaymentTransactions', dealId] }); } catch (cause) { setError(cause instanceof Error ? cause.message : 'ساخت لینک پرداخت ناموفق بود.'); } }} className="no-print rounded border border-emerald-600 px-3 py-2 text-sm text-emerald-700">ارسال لینک پرداخت</button>
      {invoicePaymentUrl && <a href={invoicePaymentUrl} target="_blank" rel="noreferrer" className="no-print ms-2 text-sm text-emerald-700 underline">رفتن به پرداخت آنلاین</a>}
      <style>{`@page { size: A4 ${printSettings.orientation === 'landscape' ? 'landscape' : 'portrait'}; } @media print { body * { visibility: hidden !important; } #invoice-print, #invoice-print * { visibility: visible !important; } #invoice-print { display: block !important; position: absolute; inset: 0; width: 100%; padding: 24px; color: #111827; background: #fff; } .no-print { display: none !important; } }`}</style>
      <button type="button" onClick={() => window.print()} className="no-print inline-flex items-center gap-2 rounded border px-3 py-2 text-sm"><Printer className="h-4 w-4" />چاپ فاکتور</button>
      <article id="invoice-print" aria-label="نسخه چاپ فاکتور" data-orientation={printSettings.orientation || 'portrait'} className="hidden print:block" style={{ border: printSettings.bordered === false ? '0' : '1px solid #cbd5e1', fontFamily: invoiceTemplate?.fontFamily || 'inherit', color: invoiceTemplate?.accentColor || '#047857' }}>
        <header className="mb-6 flex items-center justify-between border-b pb-4"><div className="flex items-center gap-4">{invoiceTemplate?.logoUrl && <img src={invoiceTemplate.logoUrl} alt="لوگوی قالب فاکتور" className="max-h-16 max-w-32 object-contain" />}<div><h2 className="text-xl font-bold">{invoiceTemplate?.name || 'فاکتور و پیش‌فاکتور'}</h2><p>{dealName}</p><p>شماره: {result.numberLabel || '—'}</p></div></div>{invoiceTemplate?.sealUrl && <img src={invoiceTemplate.sealUrl} alt="مهر قالب فاکتور" className="max-h-20 max-w-28 object-contain" />}</header>
        <table className="w-full border-collapse text-right"><thead><tr className="border-b">{(invoiceTemplate?.columns || ['name', 'quantity', 'unitPrice', 'total']).map((column) => <th key={column} className="p-2">{{ name: 'شرح', quantity: 'تعداد', unitPrice: 'قیمت واحد', total: 'جمع' }[column] || column}</th>)}</tr></thead><tbody>{(itemsQuery.data?.list || []).map((item) => <tr key={item.id} className="border-b">{(invoiceTemplate?.columns || ['name', 'quantity', 'unitPrice', 'total']).map((column) => <td key={column} className="p-2">{column === 'name' ? item.name || item.productName : column === 'quantity' ? toPersianDigits(item.quantity || 0) : column === 'unitPrice' ? formatIranCurrency(item.unitPrice || 0) : column === 'total' ? formatIranCurrency(item.lineTotal || 0) : ''}</td>)}</tr>)}</tbody></table>
        <p className="mt-6 text-left font-bold">مبلغ نهایی: {formatIranCurrency(result.total)}</p>
      </article>
    </>}
    {result && <div className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
      <h3 className="text-sm font-semibold">زمان‌بندی پرداخت</h3>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="space-y-1 text-xs">تعداد اقساط<input aria-label="تعداد اقساط" type="number" min="1" max="120" value={installmentCount} onChange={(event) => setInstallmentCount(Math.max(1, Math.min(120, Number(event.target.value))))} className="w-full rounded border p-2" /></label>
        <label className="space-y-1 text-xs">فاصله اقساط (روز)<input aria-label="فاصله اقساط (روز)" type="number" min="1" max="365" value={intervalDays} onChange={(event) => setIntervalDays(Math.max(1, Math.min(365, Number(event.target.value))))} className="w-full rounded border p-2" /></label>
        <label className="space-y-1 text-xs">تاریخ شروع برنامه<input aria-label="تاریخ شروع برنامه" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="w-full rounded border p-2" /></label>
      </div>
      <button type="button" disabled={saving} onClick={() => void createSchedule()} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-50">ساخت برنامه اقساط</button>
      {schedule && <p role="status" className="text-sm text-emerald-700">{toPersianDigits(schedule.list.length)} قسط ساخته شد. جمع اقساط: {formatIranCurrency(schedule.total)}</p>}
      {selectedInvoiceId && installmentSummaryQuery.data && <p className="text-sm">جمع اقساط: {formatIranCurrency(installmentSummaryQuery.data.total)} · پرداخت‌شده: {formatIranCurrency(installmentSummaryQuery.data.paid)} · مانده: {formatIranCurrency(installmentSummaryQuery.data.remaining)}</p>}
      {selectedInvoiceId && (installmentsQuery.data?.list || []).length > 0 && <div className="space-y-2" aria-label="اقساط ثبت‌شده"><h4 className="text-sm font-semibold">اقساط ثبت‌شده</h4>{installmentsQuery.data?.list.map((installment) => {
        const draft = installmentDrafts[installment.id] || { amount: String(installment.amount), dueDate: installment.dueDate };
        const editable = installment.status === 'Pending';
        return <div key={installment.id} className="grid grid-cols-1 items-end gap-2 rounded border p-2 sm:grid-cols-4">
          <span className="text-sm">{installment.name} · {installment.status === 'Paid' ? 'پرداخت‌شده' : installment.status === 'Pending' ? 'در انتظار' : installment.status}</span>
          <label className="space-y-1 text-xs">مبلغ قسط<input aria-label={`مبلغ ${installment.name}`} type="number" min="1" disabled={!editable} value={draft.amount} onChange={(event) => setInstallmentDrafts((current) => ({ ...current, [installment.id]: { ...draft, amount: event.target.value } }))} className="w-full rounded border p-2" /></label>
          <label className="space-y-1 text-xs">سررسید قسط<input aria-label={`سررسید ${installment.name}`} type="date" disabled={!editable} value={draft.dueDate} onChange={(event) => setInstallmentDrafts((current) => ({ ...current, [installment.id]: { ...draft, dueDate: event.target.value } }))} className="w-full rounded border p-2" /></label>
          {editable && <button type="button" className="rounded border px-3 py-2 text-sm" onClick={async () => { try { await apiClient.put(`/BidarPaymentInstallment/${encodeURIComponent(installment.id)}`, { amount: Number(draft.amount), dueDate: draft.dueDate }); setSavedInstallmentId(installment.id); await queryClient.invalidateQueries({ queryKey: ['invoiceInstallments', selectedInvoiceId] }); await queryClient.invalidateQueries({ queryKey: ['invoiceInstallmentSummary', selectedInvoiceId] }); } catch (cause) { setError(cause instanceof Error ? cause.message : 'ذخیره قسط ناموفق بود.'); } }}>ذخیره قسط</button>}
          {editable && <button type="button" className="rounded border px-3 py-2 text-sm" onClick={async () => { try { const payment = await apiClient.post<{ url: string }>('/BidarPaymentInstallment/' + encodeURIComponent(installment.id) + '/payment-link', {}); setError(''); setPaymentUrlByInstallment((current) => ({ ...current, [installment.id]: payment.url })); await queryClient.invalidateQueries({ queryKey: ['dealPaymentTransactions', dealId] }); } catch (cause) { setError(cause instanceof Error ? cause.message : 'ساخت لینک پرداخت ناموفق بود.'); } }}>لینک پرداخت قسط</button>}
          {(paymentUrlByInstallment[installment.id] || installment.paymentUrl) && <a href={paymentUrlByInstallment[installment.id] || installment.paymentUrl} target="_blank" rel="noreferrer" className="text-xs text-emerald-700 underline">رفتن به پرداخت آنلاین</a>}
          {savedInstallmentId === installment.id && <span role="status" className="text-xs text-emerald-700">قسط ذخیره شد.</span>}
        </div>;
      })}</div>}
      {(transactionQuery.data?.list || []).length > 0 && <div aria-label="سابقه پرداخت آنلاین" className="space-y-2"><h4 className="text-sm font-semibold">سابقه پرداخت آنلاین</h4><ul className="divide-y">{transactionQuery.data?.list.map((transaction) => <li key={transaction.id} className="flex flex-wrap justify-between gap-2 py-2 text-xs"><span>{transaction.name} · {transaction.status === 'Paid' ? 'پرداخت‌شده' : transaction.status === 'Failed' ? 'ناموفق' : 'در انتظار پرداخت'}</span><span>{formatIranCurrency(transaction.amount)}</span>{transaction.referenceId && <span>کد پیگیری {transaction.referenceId}</span>}</li>)}</ul></div>}
    </div>}
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
  </section>;
};
