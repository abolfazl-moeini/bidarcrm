/**
 * BidarCRM - RottenBadge Component
 *
 * Displays pipeline staleness for deals requiring attention:
 * - rotten (gray): past the stage rotten threshold
 * - stale (red "فاسد"): past the stage stale threshold
 * - globally stale (red "فاسد کلی"): past the pipeline global threshold
 */

import React from 'react';
import { Flame } from 'lucide-react';
import { toPersianDigits } from '../../../lib/currency';
import { Opportunity } from '../../../types/espocrm';
import { StaleState } from '../hooks/useKanbanDeals';

export interface RottenBadgeProps {
  deal?: Opportunity;
  isRotten?: boolean;
  daysSinceLastActivity?: number;
  staleState?: StaleState;
  className?: string;
}

const GRAY_BADGE = 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/25';
const RED_BADGE = 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/25';

export const RottenBadge: React.FC<RottenBadgeProps> = ({
  deal,
  isRotten = deal?.isRotten,
  daysSinceLastActivity = deal?.daysSinceLastActivity,
  staleState = deal?.staleState ?? 'rotten',
  className = '',
}) => {
  if (!isRotten) {
    return null;
  }

  if (staleState === 'stale') {
    return (
      <span
        className={`bidar-rotten-badge inline-flex items-center shrink-0 whitespace-nowrap gap-1 px-2 py-0.5 rounded-md border text-[10px] font-medium tracking-tight ${RED_BADGE} ${className}`}
        title="معامله فاسد"
        dir="rtl"
      >
        <Flame className="w-3 h-3 flex-shrink-0 animate-pulse" />
        <span>فاسد</span>
      </span>
    );
  }

  if (staleState === 'globalStale') {
    return (
      <span
        className={`bidar-rotten-badge inline-flex items-center shrink-0 whitespace-nowrap gap-1 px-2 py-0.5 rounded-md border text-[10px] font-medium tracking-tight ${RED_BADGE} ${className}`}
        title="معامله فاسد کلی"
        dir="rtl"
      >
        <Flame className="w-3 h-3 flex-shrink-0 animate-pulse" />
        <span>فاسد کلی</span>
      </span>
    );
  }

  const hasDays = typeof daysSinceLastActivity === 'number' && daysSinceLastActivity > 0;
  const label = hasDays
    ? `${toPersianDigits(daysSinceLastActivity)} روز بدون پیگیری`
    : 'نیازمند اقدام فوری';

  return (
    <span
      className={`bidar-rotten-badge inline-flex items-center shrink-0 whitespace-nowrap gap-1 px-2 py-0.5 rounded-md border text-[10px] font-medium tracking-tight ${GRAY_BADGE} ${className}`}
      title={label}
      dir="rtl"
    >
      <Flame className="w-3 h-3 flex-shrink-0 animate-pulse" />
      <span>{label}</span>
    </span>
  );
};

export default RottenBadge;
