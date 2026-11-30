/**
 * BidarCRM - DealCard Component
 *
 * Renders an individual deal card with Didar-inspired sales ergonomics,
 * dark/light adaptive styling, HTML5 draggable support, and formatted currency.
 */

import React, { useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, User, Clock, Package } from 'lucide-react';
import { Opportunity } from '../../../types/espocrm';
import { formatToman, toPersianDigits } from '../../../lib/currency';
import { RottenBadge } from './RottenBadge';
import { NextActivityIndicator } from './NextActivityIndicator';
import { apiClient } from '../../../lib/api-client';

export interface DealCardProps {
  deal: Opportunity;
  className?: string;
  onClick?: () => void;
  onCreateActivity?: (deal: Opportunity) => void;
  showAmount?: boolean;
}

export const DealCard: React.FC<DealCardProps> = ({ deal, className = '', onClick, onCreateActivity, showAmount = true }) => {
  const isDraggingRef = useRef(false);
  const dragResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (dragResetTimerRef.current) {
        clearTimeout(dragResetTimerRef.current);
      }
    };
  }, []);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    if (dragResetTimerRef.current) {
      clearTimeout(dragResetTimerRef.current);
      dragResetTimerRef.current = null;
    }
    isDraggingRef.current = true;
    e.dataTransfer.setData('application/x-bidar-deal', deal.id);
    e.dataTransfer.setData('text/plain', deal.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    if (dragResetTimerRef.current) {
      clearTimeout(dragResetTimerRef.current);
    }
    // Suppress accidental click events fired immediately on drag release
    dragResetTimerRef.current = setTimeout(() => {
      isDraggingRef.current = false;
      dragResetTimerRef.current = null;
    }, 100);
  };

  const handleClick = () => {
    if (isDraggingRef.current) {
      return;
    }
    onClick?.();
  };

  const hasCustomer = Boolean(deal.accountName || deal.contactName);

  // §23: number of product line items on the deal (cheap total-only query, cached).
  const itemsQuery = useQuery({
    queryKey: ['dealItemCount', deal.id],
    queryFn: async () => {
      try {
        const response = await apiClient.get<{ total: number }>(`/BidarDealItem?maxSize=1&where[0][type]=equals&where[0][attribute]=opportunityId&where[0][value]=${encodeURIComponent(deal.id)}`);
        return typeof response.total === 'number' ? response.total : 0;
      } catch {
        return 0;
      }
    },
    staleTime: 1000 * 60,
  });
  const itemCount = itemsQuery.data || 0;

  return (
    <div
      data-testid={`deal-card-${deal.id}`}
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onClick={handleClick}
      className={`bidar-deal-card group relative ${deal.isRotten ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800' : 'bg-white dark:bg-slate-800/95 border-slate-200 dark:border-slate-700/80'} hover:bg-slate-50/90 dark:hover:bg-slate-700 border hover:border-emerald-500/40 dark:hover:border-emerald-500/40 rounded-xl p-3.5 shadow-sm hover:shadow-md transition-all duration-150 cursor-grab active:cursor-grabbing select-none ${className}`}
      dir="rtl"
    >
      {/* Top Row: Deal Name & Rotten Flag */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors line-clamp-2 leading-relaxed">
          {deal.name}
        </h4>
        <div className="flex items-center gap-1"><RottenBadge deal={deal} /><NextActivityIndicator activityAt={deal.nextActivityAt} onSchedule={onCreateActivity ? () => onCreateActivity(deal) : undefined} />{itemCount > 0 && <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-sky-700 dark:text-sky-400 text-[10px] font-medium whitespace-nowrap"><Package className="w-3 h-3" /><span>{toPersianDigits(itemCount)} محصول</span></span>}</div>
      </div>

      {/* Customer / Account Link */}
      {hasCustomer && (
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mb-2.5 truncate">
          {deal.accountName ? (
            <>
              <Building2 className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 flex-shrink-0" />
              <span className="truncate font-medium">{deal.accountName}</span>
            </>
          ) : (
            <>
              <User className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 flex-shrink-0" />
              <span className="truncate font-medium">{deal.contactName}</span>
            </>
          )}
        </div>
      )}

      {/* Footer: Amount & Last Activity */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700/70 text-xs">
        {showAmount ? <span className="font-semibold text-emerald-700 dark:text-emerald-400 font-mono text-left" dir="ltr">
          {formatToman(deal.amount || 0)}
        </span> : <span aria-label="مبلغ معامله پنهان است" className="text-slate-400">••••••</span>}

        {deal.daysSinceLastActivity !== undefined && deal.daysSinceLastActivity > 0 && (
          <span className="text-[10px] text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>{deal.daysSinceLastActivity} روز پیش</span>
          </span>
        )}
      </div>

      {onCreateActivity && <button type="button" aria-label={`ثبت فعالیت بعدی برای ${deal.name}`} onClick={(event) => { event.stopPropagation(); onCreateActivity(deal); }} className="mt-2 rounded-md border border-emerald-200 px-2 py-1 text-[10px] text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-300 dark:hover:bg-emerald-950/40">+ فعالیت بعدی</button>}
    </div>
  );
};

export default DealCard;
