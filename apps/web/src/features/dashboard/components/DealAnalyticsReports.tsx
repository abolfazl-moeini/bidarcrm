import React, { useState } from 'react';
import { formatCurrency, toPersianDigits } from '../../../lib/iran-format';

type Trend = { period: string; createdCount: number; wonCount: number; lostCount: number; openCount: number; wonAmount: number; lostAmount: number; openAmount: number };
type Aggregate = { key: string; label: string; count: number; amount: number };

export const DealAnalyticsReports: React.FC<{
  trend?: Trend[];
  velocity?: { wonAverageDays: number | null; lostAverageDays: number | null; wonCount: number; lostCount: number };
  salesByProduct?: Aggregate[];
}> = ({ trend = [], velocity, salesByProduct = [] }) => {
  const [expandedPeriod, setExpandedPeriod] = useState<string | null>(null);
  return <div className="space-y-4">
  <section aria-label="روند معاملات" className="space-y-2 rounded-xl border bg-white p-4 dark:bg-slate-900">
    <h2 className="font-semibold">روند معاملات بر اساس ماه</h2>
    {trend.length ? <div className="space-y-2">{trend.map((row) => <div key={row.period} className="rounded border-b py-2">
      <button type="button" aria-label={`${expandedPeriod === row.period ? 'بستن' : 'جزئیات'} ${row.period}`} aria-expanded={expandedPeriod === row.period} onClick={() => setExpandedPeriod((current) => current === row.period ? null : row.period)} className="grid w-full grid-cols-[5rem_1fr_1fr_1fr] items-center gap-2 text-start text-xs">
        <strong>{row.period}</strong><span aria-label={`${row.period} معاملات ورودی`}>ورودی {toPersianDigits(row.createdCount)}</span><span aria-label={`${row.period} فروش موفق`}>موفق {toPersianDigits(row.wonCount)}</span><span aria-label={`${row.period} معاملات ناموفق`}>ناموفق {toPersianDigits(row.lostCount)}</span>
      </button>
      {expandedPeriod === row.period && <div className="mt-2 grid gap-2 rounded bg-slate-50 p-2 text-xs dark:bg-slate-800 sm:grid-cols-3" aria-label={`جزئیات ماه ${row.period}`}>
        <span>ورودی باز: {toPersianDigits(row.openCount)} · مبلغ {formatCurrency(row.openAmount)}</span><span>مبلغ موفق: {formatCurrency(row.wonAmount)}</span><span>مبلغ ناموفق: {formatCurrency(row.lostAmount)}</span>
      </div>}
    </div>)}</div> : <p className="text-xs text-slate-500">دادهٔ روندی در این بازه موجود نیست.</p>}
  </section>
  <section aria-label="سرعت تبدیل" className="grid gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 sm:grid-cols-2">
    <h2 className="sm:col-span-2 font-semibold">سرعت تبدیل</h2>
    <p className="rounded-lg bg-emerald-50 p-3 text-sm dark:bg-emerald-950">موفق: {velocity?.wonAverageDays == null ? '—' : `${toPersianDigits(velocity.wonAverageDays)} روز`} · {toPersianDigits(velocity?.wonCount || 0)} معامله</p>
    <p className="rounded-lg bg-rose-50 p-3 text-sm dark:bg-rose-950">ناموفق: {velocity?.lostAverageDays == null ? '—' : `${toPersianDigits(velocity.lostAverageDays)} روز`} · {toPersianDigits(velocity?.lostCount || 0)} معامله</p>
  </section>
  <section aria-label="فروش بر اساس محصول" className="space-y-2 rounded-xl border bg-white p-4 dark:bg-slate-900">
    <h2 className="font-semibold">فروش بر اساس محصول</h2>
    {salesByProduct.length ? <ul>{salesByProduct.map((product) => <li key={product.key} className="flex justify-between border-b py-2 text-sm"><span>{product.label} · {toPersianDigits(product.count)}</span><strong>{formatCurrency(product.amount)}</strong></li>)}</ul> : <p className="text-xs text-slate-500">فروش محصولی در این بازه ثبت نشده است.</p>}
  </section>
</div>;
};
