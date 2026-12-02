/**
 * BidarCRM - SalesFunnelChart Component
 *
 * Visualizes pipeline deal distribution across sales funnel stages
 * with horizontal progression bars, dark/light adaptation, and Persian currency formatting.
 */

import React from 'react';
import { Filter } from 'lucide-react';
import { formatToman, toPersianDigits } from '../../../lib/currency';

export interface FunnelStage {
  stageId: string;
  stageName: string;
  count: number;
  amount: number;
  color?: string;
}

export interface SalesFunnelChartProps {
  stages: FunnelStage[];
  className?: string;
}

const DEFAULT_STAGE_COLORS = ['#10B981', '#059669', '#0D9488', '#0F766E', '#0284C7'];

export const SalesFunnelChart: React.FC<SalesFunnelChartProps> = ({ stages, className = '' }) => {
  const maxAmount = Math.max(...stages.map((s) => s.amount), 1);

  return (
    <div
      className={`report-card font-vazirmatn bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm ${className}`}
      dir="rtl"
    >
      <div className="flex items-center justify-between mb-5 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Filter className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">قیف فروش معاملات</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">حجم و ارزش معاملات به تفکیک مراحل کاریز</p>
          </div>
        </div>
        <span className="text-xs text-slate-600 dark:text-slate-400 font-medium bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
          {toPersianDigits(stages.length)} مرحله
        </span>
      </div>

      <div className="space-y-4">
        {stages.map((stage, index) => {
          const color = stage.color || DEFAULT_STAGE_COLORS[index % DEFAULT_STAGE_COLORS.length];
          const percentage = Math.max(Math.round((stage.amount / maxAmount) * 100), 12);
          const previousCount = index > 0 ? stages[index - 1].count : stage.count;
          const dropOff = index > 0 && previousCount > 0 ? Math.min(100, Math.max(0, Math.round(((previousCount - stage.count) / previousCount) * 100))) : 0;

          return (
            <div key={stage.stageId || index} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{stage.stageName}</span>
                  <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                    ({toPersianDigits(stage.count)} معامله)
                  </span>
                  {index > 0 && <span className="text-amber-700 dark:text-amber-300 text-[11px]" aria-label={`ریزش نسبت به مرحله قبل: ${toPersianDigits(dropOff)}٪`}>
                    ریزش نسبت به مرحله قبل: {toPersianDigits(dropOff)}٪
                  </span>}
                </div>
                <span className="font-medium text-slate-700 dark:text-slate-300 font-vazirmatn tabular-nums text-left" dir="ltr">
                  {formatToman(stage.amount)}
                </span>
              </div>

              {/* Progress bar */}
              <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full transition-all duration-500 shadow-sm"
                  style={{
                    width: `${percentage}%`,
                    backgroundColor: color,
                  }}
                />
              </div>
            </div>
          );
        })}

        {stages.length === 0 && (
          <div className="h-36 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            داده‌ای در قیف فروش یافت نشد
          </div>
        )}
      </div>
    </div>
  );
};

export default SalesFunnelChart;
