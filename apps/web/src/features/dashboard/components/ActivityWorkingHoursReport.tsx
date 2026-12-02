import React from 'react';
import { toPersianDigits } from '../../../lib/iran-format';

export const ActivityWorkingHoursReport: React.FC<{ byHour?: Record<number, number> }> = ({ byHour = {} }) => {
  const hours = Array.from({ length: 15 }, (_, index) => index + 9);
  const peak = Math.max(1, ...hours.map((hour) => byHour[hour] || 0));
  return <section aria-label="فعالیت‌ها بر اساس ساعات کاری" className="space-y-3 rounded-xl border bg-white p-4 dark:bg-slate-900">
    <header><h2 className="font-semibold">فعالیت‌ها بر اساس ساعات کاری</h2><p className="text-xs text-slate-500">از ۰۹:۰۰ تا ۲۳:۰۰</p></header>
    <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-15">
      {hours.map((hour) => {
        const count = byHour[hour] || 0;
        return <div key={hour} data-hour-bucket={hour} data-count={count} title={`${hour}:00 · ${count}`} className="flex min-w-0 flex-col items-center gap-1 rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
          <span className="h-12 w-full rounded bg-emerald-100 dark:bg-emerald-950" style={{ backgroundImage: `linear-gradient(to top, #10b981 ${Math.round(count / peak * 100)}%, transparent ${Math.round(count / peak * 100)}%)` }} aria-hidden="true" />
          <span className="text-[10px] tabular-nums">{toPersianDigits(String(hour).padStart(2, '0'))}:۰۰</span>
          <span className="text-[10px] font-semibold tabular-nums">{toPersianDigits(count)}</span>
        </div>;
      })}
    </div>
  </section>;
};
