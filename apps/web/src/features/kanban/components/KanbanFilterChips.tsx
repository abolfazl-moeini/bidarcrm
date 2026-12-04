import React from 'react';
import { X } from 'lucide-react';

export interface FilterChip {
  id: string;
  label: string;
  onClear: () => void;
}

export interface KanbanFilterChipsProps {
  chips: FilterChip[];
  savedActive: boolean;
  onClearSaved: () => void;
  onOpenAdvanced: () => void;
}

/**
 * Plan 3 — compact modern filter bar: active-filter chips with per-chip
 * clear + a single entry point to the advanced AND/OR builder drawer.
 */
export const KanbanFilterChips: React.FC<KanbanFilterChipsProps> = ({
  chips,
  savedActive,
  onClearSaved,
  onOpenAdvanced,
}) => (
  <div className="flex flex-wrap items-center gap-2" aria-label="فیلترهای فعال کاریز">
    <button
      type="button"
      onClick={onOpenAdvanced}
      className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
    >
      فیلتر پیشرفته
    </button>
    {savedActive && (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-700 dark:text-emerald-300">
        فیلتر ذخیره‌شده فعال
        <button
          type="button"
          onClick={onClearSaved}
          aria-label="حذف فیلتر ذخیره‌شده"
          className="rounded-full p-0.5 hover:bg-emerald-500/20"
        >
          <X className="w-3 h-3" />
        </button>
      </span>
    )}
    {chips.map((chip) => (
      <span
        key={chip.id}
        className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200"
      >
        {chip.label}
        <button
          type="button"
          onClick={chip.onClear}
          aria-label={`حذف فیلتر ${chip.label}`}
          className="rounded-full p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        >
          <X className="w-3 h-3" />
        </button>
      </span>
    ))}
    {chips.length === 0 && !savedActive && (
      <span className="text-[11px] text-slate-400">بدون فیلتر — همه معاملات نمایش داده می‌شوند.</span>
    )}
  </div>
);

export default KanbanFilterChips;
