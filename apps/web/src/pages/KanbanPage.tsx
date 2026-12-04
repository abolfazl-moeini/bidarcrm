/**
 * BidarCRM - KanbanPage Component
 *
 * Full pipeline management screen offering:
 * - Didar-inspired sales kanban board with stage aggregations
 * - GAP-01: Loss Reason selector when moving deals to Closed Lost
 * - GAP-06: Forecast (پیش‌بینی) view tab grouping deals by Jalali month of closeDate
 * - Dark/light adaptive theming and quick creation actions
 */

import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, AlertCircle, RefreshCw, Columns3, TrendingUp, Calendar } from 'lucide-react';
import { useKanbanDeals } from '../features/kanban/hooks/useKanbanDeals';
import { KanbanBoard } from '../features/kanban/components/KanbanBoard';
import { KanbanFilterBar } from '../features/kanban/components/KanbanFilterBar';
import { DealCard } from '../features/kanban/components/DealCard';
import { DealCreateModal } from '../features/kanban/components/DealCreateModal';
import { isDueTodayOrOverdue } from '../features/kanban/components/NextActivityIndicator';
import { PipelineTransferModal } from '../features/kanban/components/PipelineTransferModal';
import { LossReasonModal } from '../features/deals/components/LossReasonModal';
import { ActivityCreateModal } from '../features/activities/components/ActivityCreateModal';
import { formatToman, toPersianDigits } from '../lib/currency';
import { getJalaliParts, PERSIAN_MONTH_NAMES } from '../lib/jalali';
import { BidarLossReason, EspoListResponse, Opportunity } from '../types/espocrm';
import { apiClient } from '../lib/api-client';
import { SavedFiltersPanel } from '../features/saved-filters/SavedFiltersPanel';
import { matchesSavedWhere, SavedWhere } from '../features/saved-filters/matchesSavedWhere';
import { useUiMode } from '../lib/ui-mode';
import { forecastAmounts } from '../features/kanban/forecast';
import { KanbanFilterChips } from '../features/kanban/components/KanbanFilterChips';
import { KanbanAdvancedFilterDrawer } from '../features/kanban/components/KanbanAdvancedFilterDrawer';
import { usePermissions } from '../features/auth/usePermissions';
import { useAuth } from '../features/auth/hooks/useAuth';

export interface KanbanPageProps {
  onNewDeal?: () => void;
  onSelectDeal?: (dealId: string) => void;
}

export type KanbanViewMode = 'kanban' | 'forecast' | 'list';

export const KanbanPage: React.FC<KanbanPageProps> = ({ onNewDeal, onSelectDeal }) => {
  const permissions = usePermissions();
  const { user } = useAuth();
  const {
    deals,
    stages,
    pipelines,
    selectedPipelineId,
    setSelectedPipelineId,
    isLoading,
    error,
    moveDeal,
    refetch,
    clearError,
  } = useKanbanDeals();

  const [viewMode, setViewMode] = useState<KanbanViewMode>('kanban');
  const [dealKpiFilter, setDealKpiFilter] = useState<'open' | 'lost' | 'won' | null>(null);
  const [onlyRotten, setOnlyRotten] = useState(false);
  const [onlyDueTodayOrOverdue, setOnlyDueTodayOrOverdue] = useState(false);
  const [onlyWithoutActivity, setOnlyWithoutActivity] = useState(false);
  const [selectedLeadSourceId, setSelectedLeadSourceId] = useState('');
  const [createdAfter, setCreatedAfter] = useState('');
  const [dealType, setDealType] = useState('all');
  const [tagFilter, setTagFilter] = useState('');
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [savedWhere, setSavedWhere] = useState<SavedWhere>();
  const [savedColumns, setSavedColumns] = useState<string[]>();
  const [pipelineTransferDealId, setPipelineTransferDealId] = useState<string | null>(null);
  const [activityDeal, setActivityDeal] = useState<Opportunity | null>(null);
  const [selectedDealIds, setSelectedDealIds] = useState<string[]>([]);
  const [bulkStageId, setBulkStageId] = useState('');
  const [bulkAssignedUserId, setBulkAssignedUserId] = useState('');
  const [exportError, setExportError] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const { mode: uiMode } = useUiMode();
  const lossReasonsQuery = useQuery<EspoListResponse<BidarLossReason>>({
    queryKey: ['bidarLossReasons'],
    queryFn: () => apiClient.get('/BidarLossReason?maxSize=100'),
    staleTime: 1000 * 60 * 5,
  });
  const leadSourcesQuery = useQuery<EspoListResponse<{ id: string; name: string; isActive?: boolean }>>({
    queryKey: ['bidarLeadSources'],
    queryFn: () => apiClient.get('/BidarLeadSource?maxSize=100'),
    staleTime: 1000 * 60 * 5,
  });

  // GAP-01: Loss reason modal state
  const [pendingLoss, setPendingLoss] = useState<{
    dealId: string;
    dealName: string;
    targetStageId: string;
    targetStageName: string;
  } | null>(null);

  // Quick deal creation modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createStageId, setCreateStageId] = useState<string | undefined>();

  const activePipeline = pipelines.find((p) => p.id === selectedPipelineId);
  const canViewDealAmount = (deal: Opportunity) => permissions.canReadDealAmount || !user?.id || deal.assignedUserId === user.id;
  const pipelineTitle = activePipeline?.name || 'کاریز فروش اصلی';
  const assignees = useMemo(() => {
    const users = new Map<string, string>();
    deals.forEach((deal) => { if (deal.assignedUserId) users.set(deal.assignedUserId, deal.assignedUserName || deal.assignedUserId); });
    return [...users].map(([id, name]) => ({ id, name }));
  }, [deals]);

  const preKpiDeals = useMemo(() => {
    return deals.filter((deal) => {
      if (!matchesSavedWhere(deal as unknown as Record<string, unknown>, savedWhere)) return false;
      if (onlyRotten && !deal.isRotten) {
        return false;
      }
      if (onlyDueTodayOrOverdue) {
        if (!isDueTodayOrOverdue(deal.nextActivityAt)) return false;
      }
      if (onlyWithoutActivity && deal.nextActivityAt) return false;
      if (selectedLeadSourceId && deal.bidarLeadSourceId !== selectedLeadSourceId) return false;
      if (createdAfter && (!deal.createdAt || deal.createdAt.slice(0, 10) < createdAfter)) return false;
      if (dealType !== 'all') {
        const status = deal.stage || '';
        if (dealType === 'open' && ['Closed Won', 'Closed Lost'].includes(status)) return false;
        if (dealType === 'won' && status !== 'Closed Won') return false;
        if (dealType === 'lost' && status !== 'Closed Lost') return false;
      }
      if (tagFilter.trim()) {
        const tags = (deal as Opportunity & { tags?: string[] | string }).tags;
        const normalizedTags = Array.isArray(tags) ? tags.join(' ') : (tags || '');
        if (!normalizedTags.toLocaleLowerCase().includes(tagFilter.trim().toLocaleLowerCase())) return false;
      }
      if (selectedAssigneeId && deal.assignedUserId !== selectedAssigneeId) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesName = deal.name?.toLowerCase().includes(q);
        const matchesAccount = deal.accountName?.toLowerCase().includes(q);
        const matchesContact = deal.contactName?.toLowerCase().includes(q);
        if (!matchesName && !matchesAccount && !matchesContact) {
          return false;
        }
      }
      return true;
    });
  }, [deals, onlyRotten, onlyDueTodayOrOverdue, onlyWithoutActivity, selectedLeadSourceId, createdAfter, dealType, tagFilter, selectedAssigneeId, searchQuery, savedWhere]);

  const getDealStatus = (deal: Opportunity) => stages.find((stage) => stage.id === deal.pipelineStageId)?.mappedStatus || deal.stage;
  const filteredDeals = useMemo(() => preKpiDeals.filter((deal) => {
    if (!dealKpiFilter) return true;
    const status = getDealStatus(deal);
    if (dealKpiFilter === 'won') return status === 'Closed Won';
    if (dealKpiFilter === 'lost') return status === 'Closed Lost';
    return status !== 'Closed Won' && status !== 'Closed Lost';
  }), [preKpiDeals, dealKpiFilter, stages]);
  const canViewAggregateAmounts = permissions.canReadDealAmount || filteredDeals.every(canViewDealAmount);
  const dealKpis = useMemo(() => {
    const isWon = (deal: Opportunity) => getDealStatus(deal) === 'Closed Won';
    const isLost = (deal: Opportunity) => getDealStatus(deal) === 'Closed Lost';
    const summarize = (items: Opportunity[]) => ({ count: items.length, amount: items.reduce((total, deal) => total + (Number(deal.amount) || 0), 0) });
    return { open: summarize(preKpiDeals.filter((deal) => !isWon(deal) && !isLost(deal))), lost: summarize(preKpiDeals.filter(isLost)), won: summarize(preKpiDeals.filter(isWon)), total: summarize(preKpiDeals) };
  }, [preKpiDeals, stages]);

  const totalAmount = filteredDeals.reduce((sum, d) => sum + (d.amount || 0), 0);

  const exportSelectedDeals = async () => {
    if (!selectedDealIds.length) return;
    try {
      setExportError('');
      const ids = encodeURIComponent(selectedDealIds.join(','));
      const blob = await apiClient.getBlob(`/BidarExport/Opportunity?ids=${ids}`);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'selected-opportunities.csv';
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : 'خروجی معاملات انتخاب‌شده ناموفق بود.');
    }
  };

  // GAP-06: Group deals by Jalali month for Forecast view
  const forecastMonths = useMemo(() => {
    const groups: Record<
      string,
      { key: string; label: string; year: number; month: number; deals: Opportunity[]; totalAmount: number; expectedAmount: number; closedAmount: number }
    > = {};

    const unscheduled: Opportunity[] = [];

    for (const deal of filteredDeals) {
      if (!deal.closeDate) {
        unscheduled.push(deal);
        continue;
      }

      try {
        const d = new Date(deal.closeDate);
        if (isNaN(d.getTime())) {
          unscheduled.push(deal);
          continue;
        }
        const { year, month } = getJalaliParts(d);
        const key = `${year}-${String(month).padStart(2, '0')}`;
        const monthName = PERSIAN_MONTH_NAMES[month - 1] || 'ماه';
        const label = `${monthName} ${toPersianDigits(year)}`;

        if (!groups[key]) {
          groups[key] = { key, label, year, month, deals: [], totalAmount: 0, expectedAmount: 0, closedAmount: 0 };
        }
        groups[key].deals.push(deal);
        groups[key].totalAmount += deal.amount || 0;
        const amounts = forecastAmounts([deal], stages);
        groups[key].expectedAmount += amounts.expected;
        groups[key].closedAmount += amounts.closed;
      } catch {
        unscheduled.push(deal);
      }
    }

    const sortedGroups = Object.values(groups).sort((a, b) => {
      if (a.year !== b.year) return a.year - b.year;
      return a.month - b.month;
    });

    if (unscheduled.length > 0) {
      const unscheduledAmount = unscheduled.reduce((sum, d) => sum + (d.amount || 0), 0);
      const unscheduledForecast = forecastAmounts(unscheduled, stages);
      sortedGroups.push({
        key: 'unscheduled',
        label: 'بدون تاریخ سررسید',
        year: 9999,
        month: 99,
        deals: unscheduled,
        totalAmount: unscheduledAmount,
        expectedAmount: unscheduledForecast.expected,
        closedAmount: unscheduledForecast.closed,
      });
    }

    return sortedGroups;
  }, [filteredDeals, stages]);

  // Handle stage move and intercept Closed Lost
  const handleMoveDeal = (dealId: string, targetStageId: string, targetStageName: string) => {
    const targetStage = stages.find((s) => s.id === targetStageId || s.name === targetStageName);
    const isLost =
      targetStage?.mappedStatus === 'Closed Lost' ||
      targetStageName.includes('ناموفق') ||
      targetStageName.includes('شکست') ||
      targetStageName.includes('باخته') ||
      targetStageName.includes('از دست رفته') ||
      targetStageName.toLowerCase().includes('lost') ||
      targetStageName === 'Closed Lost';

    if (isLost) {
      const targetDeal = deals.find((d) => d.id === dealId);
      setPendingLoss({
        dealId,
        dealName: targetDeal?.name || 'معامله',
        targetStageId,
        targetStageName,
      });
      return;
    }

    moveDeal(dealId, targetStageId, targetStageName).catch(() => {});
  };

  const handleQuickAdd = (stageId: string, _stageName: string) => {
    setCreateStageId(stageId);
    setIsCreateModalOpen(true);
  };

  const handleConfirmLoss = async (lossReason: string, lossReasonNote: string, customReasonId?: string) => {
    if (!pendingLoss) return;
    const { dealId, targetStageId, targetStageName } = pendingLoss;
    setPendingLoss(null);
    await moveDeal(dealId, targetStageId, targetStageName, lossReason, lossReasonNote, customReasonId).catch(() => {});
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse" dir="rtl">
        <div className="h-8 w-60 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        <div className="flex gap-5 overflow-x-auto pb-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="w-80 h-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex-shrink-0"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 flex flex-col h-full" dir="rtl">
      {/* Top Header Controls (Didar-style Toolbar) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            {viewMode === 'forecast' ? <TrendingUp className="w-5 h-5" /> : <Columns3 className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                {viewMode === 'forecast' ? 'پیش‌بینی فروش (ماهانه)' : pipelineTitle}
              </h1>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-md whitespace-nowrap inline-flex items-center shrink-0">
                {toPersianDigits(filteredDeals.length)} معامله
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              مجموع ارزش باز:{' '}
              <span className="font-semibold text-emerald-700 dark:text-emerald-400 font-mono text-left" dir="ltr">
                {formatToman(totalAmount)}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* GAP-06: View Mode Switcher Tabs */}
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <button
              type="button"
              data-testid="view-tab-kanban"
              onClick={() => setViewMode('kanban')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                viewMode === 'kanban'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>کاریز</span>
            </button>
            <button
              type="button"
              data-testid="view-tab-list"
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${viewMode === 'list' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'}`}
            >
              <span>فهرست</span>
            </button>
            <button
              type="button"
              data-testid="view-tab-forecast"
              onClick={() => setViewMode('forecast')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                viewMode === 'forecast'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>پیش‌بینی</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl transition cursor-pointer"
            title="به‌روزرسانی بورد"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => (onNewDeal ? onNewDeal() : setIsCreateModalOpen(true))}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>افزودن معامله</span>
          </button>
        </div>
      </div>

      {/* Filter and Pipeline Bar */}
      {uiMode === 'modern' ? (
        <section aria-label="فیلترهای کاریز" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
          <KanbanFilterChips
            chips={[
              ...(onlyRotten ? [{ id: 'rotten', label: 'فقط فاسد', onClear: () => setOnlyRotten(false) }] : []),
              ...(onlyDueTodayOrOverdue ? [{ id: 'due', label: 'امروز و گذشته', onClear: () => setOnlyDueTodayOrOverdue(false) }] : []),
              ...(onlyWithoutActivity ? [{ id: 'noact', label: 'بدون فعالیت', onClear: () => setOnlyWithoutActivity(false) }] : []),
              ...(searchQuery.trim() ? [{ id: 'search', label: `جستجو: ${searchQuery.trim()}`, onClear: () => setSearchQuery('') }] : []),
              ...(selectedLeadSourceId ? [{ id: 'source', label: 'شیوه آشنایی', onClear: () => setSelectedLeadSourceId('') }] : []),
              ...(tagFilter.trim() ? [{ id: 'tag', label: `برچسب: ${tagFilter.trim()}`, onClear: () => setTagFilter('') }] : []),
              ...(createdAfter ? [{ id: 'created', label: 'بازه ثبت', onClear: () => setCreatedAfter('') }] : []),
              ...(dealType !== 'all' ? [{ id: 'type', label: 'نوع معامله', onClear: () => setDealType('all') }] : []),
              ...(selectedAssigneeId ? [{ id: 'assignee', label: 'مسئول', onClear: () => setSelectedAssigneeId('') }] : []),
            ]}
            savedActive={Boolean(savedWhere)}
            onClearSaved={() => { setSavedWhere(undefined); setSavedColumns(undefined); }}
            onOpenAdvanced={() => setShowAdvancedFilters(true)}
          />
          <KanbanAdvancedFilterDrawer open={showAdvancedFilters} onClose={() => setShowAdvancedFilters(false)}>
            <SavedFiltersPanel entityType="Opportunity" hideExportColumns onApply={(where, columns) => { setSavedWhere(where); setSavedColumns(columns); }} />
          </KanbanAdvancedFilterDrawer>
        </section>
      ) : (
        <SavedFiltersPanel entityType="Opportunity" onApply={(where, columns) => { setSavedWhere(where); setSavedColumns(columns); }} />
      )}
      <KanbanFilterBar
        pipelines={pipelines}
        selectedPipelineId={selectedPipelineId}
        onSelectPipeline={setSelectedPipelineId}
        onlyRotten={onlyRotten}
        onToggleOnlyRotten={() => setOnlyRotten((prev) => !prev)}
        onlyDueTodayOrOverdue={onlyDueTodayOrOverdue}
        onToggleOnlyDue={() => setOnlyDueTodayOrOverdue((prev) => !prev)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        assignees={assignees}
        selectedAssigneeId={selectedAssigneeId}
        onSelectAssignee={setSelectedAssigneeId}
        onlyWithoutActivity={onlyWithoutActivity}
        onToggleOnlyWithoutActivity={() => setOnlyWithoutActivity((value) => !value)}
        onClearFilters={() => { setOnlyRotten(false); setOnlyWithoutActivity(false); setSelectedLeadSourceId(''); setCreatedAfter(''); setDealType('all'); setTagFilter(''); setSelectedAssigneeId(''); setSearchQuery(''); setSavedWhere(undefined); setSavedColumns(undefined); }}
        leadSources={leadSourcesQuery.data?.list || []}
        selectedLeadSourceId={selectedLeadSourceId}
        onSelectLeadSource={setSelectedLeadSourceId}
        createdAfter={createdAfter}
        onCreatedAfterChange={setCreatedAfter}
        dealType={dealType}
        onDealTypeChange={setDealType}
        tagFilter={tagFilter}
        onTagFilterChange={setTagFilter}
      />

      {/* Error Alert with Dismiss */}
      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3 transition"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            className="text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-200 font-semibold text-xs px-2 py-0.5 cursor-pointer"
          >
            بستن
          </button>
        </div>
      )}

      {/* Board Content (Kanban vs Forecast) */}
      <div className="flex-1 min-h-0">
        {viewMode === 'kanban' ? (
          <KanbanBoard
            stages={stages}
            deals={filteredDeals}
            onSelectDeal={onSelectDeal}
            onCreateActivity={setActivityDeal}
            onQuickAddDeal={handleQuickAdd}
            onMoveDeal={handleMoveDeal}
            onRequestPipelineTransfer={setPipelineTransferDealId}
            canViewAmount={canViewDealAmount}
            showAggregateAmounts={canViewAggregateAmounts}
          />
        ) : viewMode === 'list' ? (
          <section className="space-y-3" aria-label="فهرست معاملات">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" role="group" aria-label="شاخص‌های معاملات">
              {([
                ['open', 'معامله جاری', dealKpis.open], ['lost', 'معامله ناموفق', dealKpis.lost], ['won', 'معامله موفق', dealKpis.won], ['total', 'تعداد کل', dealKpis.total],
              ] as const).map(([key, label, summary]) => <button key={key} type="button" aria-pressed={key === 'total' ? dealKpiFilter === null : dealKpiFilter === key} onClick={() => setDealKpiFilter(key === 'total' || dealKpiFilter === key ? null : key)} className="grid gap-1 rounded-xl border bg-white p-4 text-right shadow-sm transition hover:border-emerald-400 dark:bg-slate-900">
                <span className="text-xs text-slate-500">{label}</span><strong className="text-xl">{toPersianDigits(summary.count)}</strong><span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{canViewAggregateAmounts ? formatToman(summary.amount) : '••••••'}</span>
              </button>)}
            </div>
            {selectedDealIds.length > 0 && <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-white p-3 dark:bg-slate-900"><span className="text-xs">{toPersianDigits(selectedDealIds.length)} معامله انتخاب شد</span>{permissions.canMassUpdate && permissions.canEditOpportunity && <><select aria-label="مرحله جدید برای گروه" value={bulkStageId} onChange={(event) => setBulkStageId(event.target.value)} className="rounded border p-2 text-xs"><option value="">انتخاب مرحله</option>{stages.filter((stage) => stage.mappedStatus !== 'Closed Lost').map((stage) => <option key={stage.id} value={stage.id}>{stage.name}</option>)}</select><button type="button" disabled={!bulkStageId} onClick={async () => { const stage = stages.find((item) => item.id === bulkStageId); if (!stage) return; for (const id of selectedDealIds) await moveDeal(id, stage.id, stage.name); setSelectedDealIds([]); await refetch(); }} className="rounded bg-emerald-600 px-3 py-2 text-xs text-white disabled:opacity-50">تغییر مرحله معاملات انتخاب‌شده</button>{permissions.canReassignOpportunity && <><select aria-label="مسئول جدید برای گروه" value={bulkAssignedUserId} onChange={(event) => setBulkAssignedUserId(event.target.value)} className="rounded border p-2 text-xs"><option value="">انتخاب مسئول</option>{assignees.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select><button type="button" disabled={!bulkAssignedUserId} onClick={async () => { try { await Promise.all(selectedDealIds.map((id) => apiClient.patch(`/Opportunity/${encodeURIComponent(id)}`, { assignedUserId: bulkAssignedUserId }))); setSelectedDealIds([]); setBulkAssignedUserId(''); await refetch(); } catch (cause) { setExportError(cause instanceof Error ? cause.message : 'تغییر مسئول معاملات ناموفق بود.'); } }} className="rounded border px-3 py-2 text-xs disabled:opacity-50">تغییر مسئول معاملات انتخاب‌شده</button></>}</>}{permissions.canExport && <button type="button" onClick={() => void exportSelectedDeals()} className="rounded border px-3 py-2 text-xs">خروجی معاملات انتخاب‌شده</button>}</div>}
            {exportError && <p role="alert" className="text-sm text-rose-600">{exportError}</p>}
            <div className="overflow-x-auto rounded-xl border bg-white dark:bg-slate-900"><table className="w-full text-right text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="p-3"><label className="flex items-center gap-1"><input aria-label="انتخاب این صفحه" type="checkbox" checked={filteredDeals.length>0&&filteredDeals.every((deal)=>selectedDealIds.includes(deal.id))} onChange={(event)=>setSelectedDealIds((current)=>event.target.checked?[...new Set([...current,...filteredDeals.map((deal)=>deal.id)])]:current.filter((id)=>!filteredDeals.some((deal)=>deal.id===id)))} />انتخاب</label></th>{(!savedColumns || savedColumns.includes('name')) && <th className="p-3">معامله</th>}<th className="p-3">شرکت</th>{(!savedColumns || savedColumns.includes('stage')) && <th className="p-3">مرحله</th>}<th className="p-3">مسئول</th>{(!savedColumns || savedColumns.includes('amount')) && <th className="p-3">مبلغ</th>}{savedColumns?.includes('closeDate') && <th className="p-3">تاریخ بستن</th>}{savedColumns?.includes('currencyCode') && <th className="p-3">ارز</th>}</tr></thead><tbody className="divide-y">{filteredDeals.map((deal) => <tr key={deal.id}><td className="p-3"><input aria-label={`انتخاب معامله ${deal.name}`} type="checkbox" checked={selectedDealIds.includes(deal.id)} onChange={(event) => setSelectedDealIds((current) => event.target.checked ? [...current, deal.id] : current.filter((id) => id !== deal.id))} /></td>{(!savedColumns || savedColumns.includes('name')) && <td className="p-3"><button type="button" onClick={() => onSelectDeal?.(deal.id)} className="font-medium text-emerald-700">{deal.name}</button></td>}<td className="p-3">{deal.accountName || deal.contactName || '—'}</td>{(!savedColumns || savedColumns.includes('stage')) && <td className="p-3">{deal.stage}</td>}<td className="p-3">{deal.assignedUserName || '—'}</td>{(!savedColumns || savedColumns.includes('amount')) && <td className="p-3">{canViewDealAmount(deal) ? formatToman(deal.amount || 0) : '••••••'}</td>}{savedColumns?.includes('closeDate') && <td className="p-3">{deal.closeDate || '—'}</td>}{savedColumns?.includes('currencyCode') && <td className="p-3">{deal.currencyCode || '—'}</td>}</tr>)}</tbody></table></div>
          </section>
        ) : (
          /* GAP-06: Forecast View Columns */
          <div
            data-testid="forecast-view"
            className="flex gap-4 sm:gap-5 overflow-x-auto pb-6 items-start select-none scroll-smooth"
            dir="rtl"
          >
            {forecastMonths.length === 0 ? (
              <div className="w-full text-center py-16 text-slate-400 text-xs">
                هیچ معامله‌ای برای پیش‌بینی ثبت نشده است.
              </div>
            ) : (
              forecastMonths.map((group) => (
                <div
                  key={group.key}
                  className="w-72 sm:w-80 flex-shrink-0 bg-slate-100/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl flex flex-col max-h-[calc(100vh-270px)]"
                >
                  {/* Column Header */}
                  <div className="p-3.5 border-b border-slate-200 dark:border-slate-800/80 bg-white/50 dark:bg-slate-800/40 rounded-t-2xl">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          {group.label}
                        </h3>
                      </div>
                      <span className="text-[11px] font-semibold bg-slate-200/80 dark:bg-slate-700/80 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-full whitespace-nowrap inline-flex items-center shrink-0">
                        {toPersianDigits(group.deals.length)}
                      </span>
                    </div>
                    {canViewAggregateAmounts && <div className="space-y-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 font-mono text-left" dir="ltr">
                      <div>ارزش کل: {formatToman(group.totalAmount)}</div>
                      <div>فروش قطعی: {formatToman(group.closedAmount)}</div>
                      <div>مورد انتظار: {formatToman(group.expectedAmount + group.closedAmount)}</div>
                    </div>}
                  </div>

                  {/* Deals List */}
                  <div className="p-3 space-y-3 overflow-y-auto flex-1">
                    {group.deals.map((deal) => (
                      <DealCard
                        key={deal.id}
                        deal={deal}
                        showAmount={canViewDealAmount(deal)}
                        onClick={onSelectDeal ? () => onSelectDeal(deal.id) : undefined}
                        onCreateActivity={setActivityDeal}
                      />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* GAP-01: Loss Reason Modal */}
      {pipelineTransferDealId && <PipelineTransferModal
        dealId={pipelineTransferDealId}
        sourcePipelineId={selectedPipelineId}
        pipelines={pipelines}
        onClose={() => setPipelineTransferDealId(null)}
        onTransferred={() => { setPipelineTransferDealId(null); void refetch(); }}
      />}

      <LossReasonModal
        isOpen={Boolean(pendingLoss)}
        dealName={pendingLoss?.dealName}
        onConfirm={handleConfirmLoss}
        onClose={() => setPendingLoss(null)}
        dynamicReasons={lossReasonsQuery.data?.list || []}
      />

      {/* Quick Deal Create Modal */}
      <DealCreateModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setCreateStageId(undefined);
        }}
        stages={stages}
        defaultPipelineId={activePipeline?.id || selectedPipelineId}
        defaultStageId={createStageId}
        onSuccess={async () => {
          await refetch();
        }}
      />
      {activityDeal && <ActivityCreateModal
        isOpen
        onClose={() => setActivityDeal(null)}
        initialData={{ parentId: activityDeal.id, parentType: 'Opportunity', name: `پیگیری ${activityDeal.name}` }}
        onSuccess={async () => { setActivityDeal(null); await refetch(); }}
      />}
    </div>
  );
};

export default KanbanPage;
