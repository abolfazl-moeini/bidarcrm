import React, { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { toPersianDigits } from '../../../lib/iran-format';

export type LeadSourceSalesMetric = {
  source: string;
  label: string;
  count: number;
  amount: number;
  openCount?: number;
  openAmount?: number;
  lostCount?: number;
  lostAmount?: number;
  wonCount?: number;
  wonAmount?: number;
};

type TimeMetric = { period: string; source: string; label: string; openCount: number; openAmount: number; lostCount: number; lostAmount: number; wonCount: number; wonAmount: number };
type Props = { sources?: LeadSourceSalesMetric[]; timeBreakdown?: TimeMetric[] };
type Metric = 'count' | 'amount';

const segments: Array<{ key: 'open' | 'lost' | 'won'; label: string; color: string }> = [
  { key: 'open', label: 'جاری', color: 'bg-amber-400' },
  { key: 'lost', label: 'ناموفق', color: 'bg-rose-500' },
  { key: 'won', label: 'موفق', color: 'bg-emerald-500' },
];

export const LeadSourceSalesReport: React.FC<Props> = ({ sources = [], timeBreakdown = [] }) => {
  const [metric, setMetric] = useState<Metric>('count');
  const [axis, setAxis] = useState<'source' | 'time'>('source');
  const [selectedSource, setSelectedSource] = useState('');
  const rows = useMemo<LeadSourceSalesMetric[]>(() => {
    if (axis === 'source') return sources.filter((item) => !selectedSource || item.source === selectedSource);
    const byPeriod = new Map<string, LeadSourceSalesMetric>();
    timeBreakdown.filter((item) => !selectedSource || item.source === selectedSource).forEach((item) => {
      const current = byPeriod.get(item.period) || { source: item.period, label: toPersianDigits(item.period), count: 0, amount: 0, openCount: 0, openAmount: 0, lostCount: 0, lostAmount: 0, wonCount: 0, wonAmount: 0 };
      current.count += item.openCount + item.lostCount + item.wonCount;
      current.amount += item.openAmount + item.lostAmount + item.wonAmount;
      current.openCount = (current.openCount || 0) + item.openCount;
      current.openAmount = (current.openAmount || 0) + item.openAmount;
      current.lostCount = (current.lostCount || 0) + item.lostCount;
      current.lostAmount = (current.lostAmount || 0) + item.lostAmount;
      current.wonCount = (current.wonCount || 0) + item.wonCount;
      current.wonAmount = (current.wonAmount || 0) + item.wonAmount;
      byPeriod.set(item.period, current);
    });
    return [...byPeriod.values()];
  }, [axis, sources, timeBreakdown, selectedSource]);
  const totals = (source: LeadSourceSalesMetric) => ({
    open: metric === 'count' ? source.openCount || 0 : source.openAmount || 0,
    lost: metric === 'count' ? source.lostCount || 0 : source.lostAmount || 0,
    won: metric === 'count' ? source.wonCount || 0 : source.wonAmount || 0,
  });

  return <section aria-label="گزارش فروش بر اساس شیوه آشنایی" className="rounded-2xl border bg-white p-5 dark:bg-slate-900" dir="rtl">
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-bold">تحلیل فروش بر اساس شیوه آشنایی</h2><p className="mt-1 text-xs text-slate-500">تفکیک معاملات جاری، ناموفق و موفق</p></div>
      <div className="flex items-center gap-2">
        <div role="group" aria-label="محور گزارش"><button type="button" aria-pressed={axis === 'source'} onClick={() => setAxis('source')} className="rounded-r border px-2 py-1.5 text-xs">بر محور شیوه آشنایی</button><button type="button" aria-pressed={axis === 'time'} onClick={() => setAxis('time')} className="rounded-l border px-2 py-1.5 text-xs">بر محور زمان</button></div>
        <label className="text-xs">شیوه آشنایی<select aria-label="فیلتر شیوه آشنایی" value={selectedSource} onChange={(event) => setSelectedSource(event.target.value)} className="mr-2 rounded border p-1.5"><option value="">همه شیوه‌ها</option>{sources.map((item) => <option key={item.source} value={item.source}>{item.label || item.source}</option>)}</select></label>
        <div role="group" aria-label="نمایش گزارش"><button type="button" aria-pressed={metric === 'count'} onClick={() => setMetric('count')} className="rounded-r border px-3 py-1.5 text-xs">تعداد</button><button type="button" aria-pressed={metric === 'amount'} onClick={() => setMetric('amount')} className="rounded-l border px-3 py-1.5 text-xs">مبلغ</button></div>
        <button type="button" aria-label="چاپ گزارش" onClick={() => window.print()} className="rounded border p-2"><Printer className="h-4 w-4" /></button>
      </div>
    </header>
    <div className="mb-4 flex gap-4 text-xs">{segments.map((segment) => <span key={segment.key} className="flex items-center gap-1.5"><i className={`h-2.5 w-2.5 rounded-full ${segment.color}`} />{segment.label}</span>)}</div>
    <div className="space-y-4">{rows.map((source) => {
      const values = totals(source);
      const total = values.open + values.lost + values.won;
      return <article key={source.source} aria-label={source.label || source.source} className="space-y-2">
        <div className="flex justify-between text-sm"><span>{source.label || source.source}</span><span className="text-slate-500">{toPersianDigits(total)} {metric === 'count' ? 'معامله' : 'ریال'}</span></div>
        <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${source.label || source.source}: جاری ${toPersianDigits(values.open)}، ناموفق ${toPersianDigits(values.lost)}، موفق ${toPersianDigits(values.won)}`}>
          {segments.map((segment) => <span key={segment.key} className={segment.color} style={{ width: `${total ? (values[segment.key] / total) * 100 : 0}%` }} />)}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">{segments.map((segment) => <span key={segment.key}>{toPersianDigits(values[segment.key])} {metric === 'count' ? segment.label : `ریال · ${segment.label}`}</span>)}</div>
      </article>;
    })}{rows.length === 0 && <p className="py-8 text-center text-sm text-slate-500">اطلاعاتی برای این فیلتر پیدا نشد.</p>}</div>
  </section>;
};
