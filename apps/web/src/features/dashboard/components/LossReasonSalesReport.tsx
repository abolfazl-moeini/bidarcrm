import React, { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { toPersianDigits } from '../../../lib/iran-format';

export type LossAxis = 'time' | 'reason' | 'user' | 'stage' | 'product';
export type LossMetric = { key: string; label: string; count: number; amount: number };
type Analysis = Record<LossAxis, LossMetric[]>;
type Props = { analysis?: Partial<Analysis>; analysisBySource?: Partial<Record<string, Partial<Analysis>>> };
const axes: Array<{ key: LossAxis; label: string }> = [
  { key: 'time', label: 'بر محور زمان' }, { key: 'reason', label: 'بر محور دلایل' }, { key: 'user', label: 'بر محور کاربران' }, { key: 'stage', label: 'بر محور مراحل کاریز' }, { key: 'product', label: 'بر محور محصول' },
];

export const LossReasonSalesReport: React.FC<Props> = ({ analysis = {}, analysisBySource = {} }) => {
  const [axis, setAxis] = useState<LossAxis>('reason');
  const [metric, setMetric] = useState<'count' | 'amount'>('count');
  const [source, setSource] = useState('');
  const [hidden, setHidden] = useState<string[]>([]);
  const sources = Object.keys(analysisBySource);
  const rows = useMemo(() => (source ? analysisBySource[source]?.[axis] : analysis[axis]) || [], [analysis, analysisBySource, axis, source]);
  const maxValue = Math.max(1, ...rows.map((row) => metric === 'count' ? row.count : row.amount));
  return <section aria-label="تحلیل فروش بر اساس دلایل عدم موفقیت" className="rounded-2xl border bg-white p-5 dark:bg-slate-900" dir="rtl">
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">تحلیل فروش بر اساس دلایل عدم موفقیت</h2><p className="mt-1 text-xs text-slate-500">مقایسهٔ معامله‌های ناموفق در پنج محور</p></div><div className="flex items-center gap-2"><label className="text-xs">شیوه آشنایی<select aria-label="فیلتر شیوه آشنایی در گزارش شکست" value={source} onChange={(event) => setSource(event.target.value)} className="mr-2 rounded border p-1.5"><option value="">همهٔ شیوه‌ها</option>{sources.map((item) => <option key={item} value={item}>{item}</option>)}</select></label><div role="group" aria-label="معیار گزارش"><button type="button" aria-pressed={metric === 'count'} onClick={() => setMetric('count')} className="rounded-r border px-3 py-1.5 text-xs">تعداد</button><button type="button" aria-pressed={metric === 'amount'} onClick={() => setMetric('amount')} className="rounded-l border px-3 py-1.5 text-xs">مبلغ</button></div><button type="button" aria-label="چاپ گزارش شکست" onClick={() => window.print()} className="rounded border p-2"><Printer className="h-4 w-4" /></button></div></header>
    <nav role="tablist" aria-label="محورهای تحلیل دلایل شکست" className="mb-4 flex flex-wrap gap-2">{axes.map((item) => <button key={item.key} type="button" role="tab" aria-selected={axis === item.key} onClick={() => { setAxis(item.key); setHidden([]); }} className={`rounded border px-3 py-1.5 text-xs ${axis === item.key ? 'bg-rose-600 text-white' : ''}`}>{item.label}</button>)}</nav>
    <div className="mb-4 space-y-2">{rows.map((row) => <label key={row.key} className="flex items-center gap-2 text-xs"><input type="checkbox" aria-label={`نمایش ${row.label}`} checked={!hidden.includes(row.key)} onChange={(event) => setHidden((items) => event.target.checked ? items.filter((key) => key !== row.key) : [...items, row.key])} />{row.label}</label>)}</div>
    <div className="space-y-3">{rows.filter((row) => !hidden.includes(row.key)).map((row) => { const value = metric === 'count' ? row.count : row.amount; return <div key={row.key} className="grid grid-cols-[minmax(6rem,10rem)_1fr_auto] items-center gap-3 text-xs"><span>{row.label}</span><div role="img" aria-label={`${row.label}: ${toPersianDigits(row.count)} معامله، ${toPersianDigits(row.amount)} ریال`} className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-rose-500" style={{ width: `${(value / maxValue) * 100}%` }} /></div><span>{toPersianDigits(value)}</span></div>; })}</div>
    <div className="mt-5 overflow-x-auto rounded-lg border"><table className="w-full text-right text-xs"><caption className="p-3 text-right font-semibold">جدول تعداد و مبلغ معاملات ناموفق</caption><thead><tr className="border-y bg-slate-50 dark:bg-slate-800"><th className="p-3 font-vazirmatn">{axes.find((item) => item.key === axis)?.label}</th><th className="p-3 font-vazirmatn">تعداد</th><th className="p-3 font-vazirmatn">مبلغ (ریال)</th></tr></thead><tbody className="divide-y">{rows.map((row) => <tr key={row.key}><td className="p-3 font-vazirmatn">{row.label}</td><td className="p-3 font-vazirmatn">{toPersianDigits(row.count)}</td><td className="p-3 font-vazirmatn">{toPersianDigits(row.amount)}</td></tr>)}</tbody></table></div>
  </section>;
};
