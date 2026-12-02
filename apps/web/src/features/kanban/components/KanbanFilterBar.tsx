/**
 * BidarCRM - KanbanFilterBar Component
 *
 * Real-time filter controls with Didar-style segmented filters,
 * pipeline selector, search bar, and rotten deal toggle.
 */

import React, { useState } from 'react';
import { Search, Flame, X } from 'lucide-react';
import { BidarLeadSource, Pipeline } from '../../../types/espocrm';
import { PipelineSelector } from './PipelineSelector';

export interface KanbanFilterBarProps {
  pipelines: Pipeline[];
  selectedPipelineId: string;
  onSelectPipeline: (pipelineId: string) => void;
  onlyRotten: boolean;
  onToggleOnlyRotten: () => void;
  onlyDueTodayOrOverdue?: boolean;
  onToggleOnlyDue?: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  assignees?: Array<{ id: string; name: string }>;
  selectedAssigneeId?: string;
  onSelectAssignee?: (id: string) => void;
  onlyWithoutActivity?: boolean;
  onToggleOnlyWithoutActivity?: () => void;
  onClearFilters?: () => void;
  leadSources?: BidarLeadSource[];
  selectedLeadSourceId?: string;
  onSelectLeadSource?: (id: string) => void;
  createdAfter?: string;
  onCreatedAfterChange?: (value: string) => void;
  dealType?: string;
  onDealTypeChange?: (value: string) => void;
  tagFilter?: string;
  onTagFilterChange?: (value: string) => void;
  className?: string;
}

export const KanbanFilterBar: React.FC<KanbanFilterBarProps> = ({
  pipelines,
  selectedPipelineId,
  onSelectPipeline,
  onlyRotten,
  onToggleOnlyRotten,
  onlyDueTodayOrOverdue = false,
  onToggleOnlyDue,
  searchQuery,
  onSearchChange,
  assignees = [],
  selectedAssigneeId = '',
  onSelectAssignee,
  onlyWithoutActivity = false,
  onToggleOnlyWithoutActivity,
  onClearFilters,
  leadSources = [], selectedLeadSourceId = '', onSelectLeadSource, createdAfter = '', onCreatedAfterChange, dealType = 'all', onDealTypeChange, tagFilter = '', onTagFilterChange,
  className = '',
}) => {
  const [filtersOpen, setFiltersOpen] = useState(false);
  return (
    <>
    <div
      className={`flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm ${className}`}
      dir="rtl"
    >
      {/* Right side: Pipeline Selector & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
        {pipelines.length > 0 && (
          <PipelineSelector
            pipelines={pipelines}
            selectedPipelineId={selectedPipelineId}
            onSelectPipeline={onSelectPipeline}
          />
        )}

        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="جستجو در معاملات (عنوان، مشتری)..."
            className="w-full pr-9 pl-8 py-2 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 transition outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition p-0.5 cursor-pointer"
              title="پاک کردن جستجو"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Left side: Segmented Filters & Rotten Quick Filter */}
      <div className="flex items-center gap-2 self-start sm:self-auto">
        <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)} className="rounded-xl border px-3 py-1.5 text-xs">فیلتر کاریز</button>
        {onSelectAssignee && <label className="flex items-center gap-1 text-xs"><span>مسئول</span><select aria-label="فیلتر مسئول معامله" value={selectedAssigneeId} onChange={(event) => onSelectAssignee(event.target.value)} className="max-w-36 rounded-lg border px-2 py-1.5"><option value="">همه مسئولان</option>{assignees.map((assignee) => <option key={assignee.id} value={assignee.id}>{assignee.name}</option>)}</select></label>}
        {onToggleOnlyDue && <button type="button" onClick={onToggleOnlyDue} aria-pressed={onlyDueTodayOrOverdue} className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${onlyDueTodayOrOverdue ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'}`}>امروز و تاریخ گذشته</button>}
        <button
          type="button"
          onClick={onToggleOnlyRotten}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition duration-150 cursor-pointer ${
            onlyRotten
              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-slate-200 dark:border-slate-800'
          }`}
          aria-pressed={onlyRotten}
        >
          <Flame
            className={`w-3.5 h-3.5 ${
              onlyRotten ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'
            }`}
          />
          <span>فقط معاملات راکد</span>
        </button>
      </div>
    </div>
    {filtersOpen && <section role="dialog" aria-label="فیلتر کاریز" className="grid gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 sm:grid-cols-2">
      <div role="tablist" aria-label="بخش‌های فیلتر" className="flex gap-2 sm:col-span-2"><button type="button" role="tab" aria-selected="true">فیلترها</button><button type="button" role="tab" aria-selected="false">مسئول معامله</button></div>
      <label className="grid gap-1 text-xs">برچسب<input aria-label="برچسب" type="text" value={tagFilter} onChange={(event) => onTagFilterChange?.(event.target.value)} placeholder="جستجوی برچسب" className="rounded border p-2" /></label>
      <label className="grid gap-1 text-xs">شیوه آشنایی<select aria-label="شیوه آشنایی" value={selectedLeadSourceId} onChange={(event) => onSelectLeadSource?.(event.target.value)} className="rounded border p-2"><option value="">همه شیوه‌ها</option>{leadSources.filter((item) => item.isActive !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="grid gap-1 text-xs">زمان ثبت معامله<input aria-label="زمان ثبت معامله" type="date" value={createdAfter} onChange={(event) => onCreatedAfterChange?.(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-xs">نوع معاملات<select aria-label="نوع معاملات" value={dealType} onChange={(event) => onDealTypeChange?.(event.target.value)} className="rounded border p-2"><option value="all">همه معاملات</option><option value="open">جاری</option><option value="won">موفق</option><option value="lost">ناموفق</option></select></label>
      {onToggleOnlyWithoutActivity && <label className="flex items-center gap-2 text-xs"><input type="checkbox" aria-label="معاملاتی که فعالیتی روی آنها نیست" checked={onlyWithoutActivity} onChange={onToggleOnlyWithoutActivity} />معاملاتی که فعالیتی روی آنها نیست</label>}
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" aria-label="نمایش معاملات فاسد شده" checked={onlyRotten} onChange={onToggleOnlyRotten} />نمایش معاملات فاسد شده</label>
      {onClearFilters && <button type="button" onClick={onClearFilters} className="justify-self-start rounded border px-3 py-2 text-xs">حذف فیلتر</button>}
    </section>}
    </>
  );
};

export default KanbanFilterBar;
