/**
 * BidarCRM - useKanbanDeals Hook
 *
 * Coordinates multi-pipeline deal queries, stage aggregations, and optimistic
 * drag-and-drop state transitions with automatic rollback on server errors.
 */

import { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../lib/api-client';
import { queryKeys } from '../../../lib/query-keys';
import { Opportunity, Pipeline, PipelineStage, EspoListResponse } from '../../../types/espocrm';

export const ESPO_STAGE_ENUMS = [
  'Prospecting',
  'Qualification',
  'Proposal',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
] as const;

export type EspoStageEnum = (typeof ESPO_STAGE_ENUMS)[number];

export type KanbanPlannedActivity = { id: string; parentId?: string; parentType?: string; dateStart?: string; status?: string };

export function getNextActivityDate(dealId: string, activities: KanbanPlannedActivity[]): string | null {
  const next = activities
    .filter((activity) => activity.parentId === dealId && activity.parentType === 'Opportunity' && ['Not Started', 'Started', 'Planned'].includes(activity.status || '') && Boolean(activity.dateStart))
    .sort((left, right) => String(left.dateStart).localeCompare(String(right.dateStart)))[0];
  return next?.dateStart || null;
}

export function isOpportunityRotten(lastActivityAt: string | null | undefined, rottenDays: number | null | undefined, stage: string | null | undefined, now = new Date()): boolean {
  if (!lastActivityAt || !rottenDays || rottenDays <= 0 || stage === 'Closed Won' || stage === 'Closed Lost') return false;
  const lastActivity = parseActivityDate(lastActivityAt);
  if (!lastActivity || lastActivity >= now) return false;
  return daysSinceTehranDay(lastActivity, now) > rottenDays;
}

export type StaleState = 'fresh' | 'rotten' | 'stale' | 'globalStale';

function tehranDayKey(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value || '00';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

/** Whole Tehran-calendar days between two instants. */
export function daysSinceTehranDay(from: Date, to = new Date()): number {
  return Math.floor((Date.parse(`${tehranDayKey(to)}T00:00:00Z`) - Date.parse(`${tehranDayKey(from)}T00:00:00Z`)) / 86400000);
}

/** Parses Espo datetime strings as UTC instants; null when absent or malformed. */
export function parseActivityDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const normalized = value.replace(' ', 'T') + (value.includes('Z') || /[+-]\d\d:\d\d$/.test(value) ? '' : 'Z');
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Three-tier staleness (§1): rotten (gray) < stage-stale (red) < pipeline-global-stale (red).
 * Closed deals are always fresh; without thresholds everything is fresh.
 */
export function getStaleState(
  lastActivityAt: string | null | undefined,
  rottenDays: number | null | undefined,
  staleDays: number | null | undefined,
  globalStaleDays: number | null | undefined,
  stage: string | null | undefined,
  now = new Date(),
): StaleState {
  if (stage === 'Closed Won' || stage === 'Closed Lost') return 'fresh';
  const lastActivity = parseActivityDate(lastActivityAt);
  if (!lastActivity || lastActivity >= now) return 'fresh';
  const days = daysSinceTehranDay(lastActivity, now);
  if (globalStaleDays && globalStaleDays > 0 && days > globalStaleDays) return 'globalStale';
  if (staleDays && staleDays > 0 && days > staleDays) return 'stale';
  if (rottenDays && rottenDays > 0 && days > rottenDays) return 'rotten';
  return 'fresh';
}

function normalizePersianStageText(input: string): string {
  return (input || '')
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\s]+/g, '');
}

/**
 * Deterministic ordered matchers mapping Persian/English stage labels to EspoCRM
 * Opportunity.stage enums.
 */
const STAGE_ENUM_RULES: Array<{ enumValue: EspoStageEnum; keywords: string[] }> = [
  {
    enumValue: 'Closed Lost',
    keywords: ['عدمتایید', 'تاییدنشده', 'ناموفق', 'شکست', 'باخته', 'ازدسترفته', 'لغو', 'lost'],
  },
  {
    enumValue: 'Proposal',
    keywords: ['پیشنویس', 'پیشفاکتور', 'ارسالپیشنهاد', 'پیشنهاد', 'proposal'],
  },
  {
    enumValue: 'Closed Won',
    keywords: ['برنده', 'فروشموفق', 'موفق', 'تاییدنهایی', 'تاییدمشتری', 'تاییدشد', 'تایید', 'won'],
  },
  {
    enumValue: 'Qualification',
    keywords: ['مذاکرهاولیه', 'پیگیریومذاکره', 'ارزیابی', 'واجدشرایط', 'qualification'],
  },
  {
    enumValue: 'Negotiation',
    keywords: ['مذاکرهنهایی', 'مذاکره', 'توافق', 'negotiation'],
  },
  {
    enumValue: 'Prospecting',
    keywords: ['سرنخ', 'تماساولیه', 'آشنایی', 'بالقوه', 'prospect'],
  },
];

/**
 * Resolves a pipeline stage name or mappedStatus into a valid EspoCRM Opportunity.stage enum.
 */
export function resolveEspoStageEnum(stageName: string, mappedStatus?: string): EspoStageEnum {
  const candidate = mappedStatus?.trim();
  if (candidate) {
    const exactMapped = ESPO_STAGE_ENUMS.find(
      (v) => v.toLowerCase() === candidate.toLowerCase()
    );
    if (exactMapped) {
      return exactMapped;
    }
  }

  const normalizedName = (stageName || '').trim().toLowerCase();
  const exactName = ESPO_STAGE_ENUMS.find((v) => v.toLowerCase() === normalizedName);
  if (exactName) {
    return exactName;
  }

  const combined = normalizePersianStageText(`${candidate || ''} ${stageName || ''}`);
  for (const rule of STAGE_ENUM_RULES) {
    if (rule.keywords.some((kw) => combined.includes(kw))) {
      return rule.enumValue;
    }
  }

  return 'Prospecting';
}

export const DEFAULT_PIPELINE_STAGES: PipelineStage[] = [
  { id: 'stage-1', name: 'سرنخ جدید', order: 1, color: '#6366f1', mappedStatus: 'Prospecting' },
  { id: 'stage-2', name: 'مذاکره اولیه', order: 2, color: '#3b82f6', mappedStatus: 'Qualification' },
  { id: 'stage-3', name: 'پیش‌نویس قرارداد', order: 3, color: '#10b981', mappedStatus: 'Proposal' },
];

export interface UseKanbanDealsReturn {
  deals: Opportunity[];
  stages: PipelineStage[];
  pipelines: Pipeline[];
  selectedPipelineId: string;
  setSelectedPipelineId: (id: string) => void;
  isLoading: boolean;
  isError: boolean;
  error: string | null;
  moveDeal: (
    dealId: string,
    targetStageId: string,
    targetStageName: string,
    lossReason?: string,
    lossReasonNote?: string,
    bidarLossReasonId?: string
  ) => Promise<void>;
  refetch: () => Promise<void>;
  clearError: () => void;
}

export function useKanbanDeals(initialPipelineId = ''): UseKanbanDealsReturn {
  const queryClient = useQueryClient();
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>(initialPipelineId);
  const [localDeals, setLocalDeals] = useState<Opportunity[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inFlightMoveIdsRef = useRef<Set<string>>(new Set());

  // 1. Fetch Pipelines
  const pipelineQuery = useQuery<EspoListResponse<Pipeline>>({
    queryKey: queryKeys.pipelines.all,
    queryFn: () => apiClient.get<EspoListResponse<Pipeline>>('/Pipeline'),
    staleTime: 1000 * 60 * 5,
  });

  const pipelines = pipelineQuery.data?.list || [];
  const activePipelineId = selectedPipelineId || pipelines[0]?.id || 'default';
  const activePipeline = pipelines.find((p) => p.id === activePipelineId) || pipelines[0];

  // Fallback query for stages if pipeline response does not contain inline stages
  const stagesQuery = useQuery<EspoListResponse<PipelineStage>>({
    queryKey: ['pipelineStages', activePipelineId],
    queryFn: async () => {
      try {
        const endpoint = activePipelineId && activePipelineId !== 'default'
          ? `/PipelineStage?maxSize=100&orderBy=order&where[0][type]=equals&where[0][attribute]=pipelineId&where[0][value]=${encodeURIComponent(activePipelineId)}`
          : '/PipelineStage?maxSize=100&orderBy=order';
        return await apiClient.get<EspoListResponse<PipelineStage>>(endpoint);
      } catch {
        return { list: [], total: 0 };
      }
    },
    staleTime: 1000 * 60 * 5,
  });

  const stages = useMemo<PipelineStage[]>(() => {
    if (activePipeline?.stages && activePipeline.stages.length > 0) {
      return activePipeline.stages;
    }
    if (stagesQuery.data?.list && stagesQuery.data.list.length > 0) {
      return stagesQuery.data.list;
    }
    return DEFAULT_PIPELINE_STAGES;
  }, [activePipeline, stagesQuery.data]);

  // 2. Fetch Opportunities (EspoCRM Opportunity does not store pipelineId in DB, so query cleanly)
  const dealsQuery = useQuery<EspoListResponse<Opportunity>>({
    queryKey: queryKeys.deals.kanban(activePipelineId),
    queryFn: () => apiClient.get<EspoListResponse<Opportunity>>('/Opportunity?maxSize=200'),
    staleTime: 1000 * 60 * 2,
  });

  const tasksQuery = useQuery<EspoListResponse<KanbanPlannedActivity>>({
    queryKey: ['kanban', 'plannedTasks'],
    queryFn: () => apiClient.get('/Task?maxSize=200&orderBy=dateStart&order=asc&where[0][type]=in&where[0][attribute]=status&where[0][value][0]=Not%20Started&where[0][value][1]=Started'),
    staleTime: 1000 * 60,
  });
  const callsQuery = useQuery<EspoListResponse<KanbanPlannedActivity>>({
    queryKey: ['kanban', 'plannedCalls'],
    queryFn: () => apiClient.get('/Call?maxSize=200&orderBy=dateStart&order=asc&where[0][type]=equals&where[0][attribute]=status&where[0][value]=Planned'),
    staleTime: 1000 * 60,
  });
  const meetingsQuery = useQuery<EspoListResponse<KanbanPlannedActivity>>({
    queryKey: ['kanban', 'plannedMeetings'],
    queryFn: () => apiClient.get('/Meeting?maxSize=200&orderBy=dateStart&order=asc&where[0][type]=equals&where[0][attribute]=status&where[0][value]=Planned'),
    staleTime: 1000 * 60,
  });

  // Sync server deals to local state, filtering by pipelineId if set while preserving in-flight optimistic moves
  useEffect(() => {
    if (dealsQuery.data?.list) {
      const list = activePipelineId && activePipelineId !== 'default'
        ? dealsQuery.data.list.filter((d) => !d.pipelineId || d.pipelineId === activePipelineId)
        : dealsQuery.data.list;
      setLocalDeals((prev) => {
        if (inFlightMoveIdsRef.current.size === 0) return list;
        const prevMap = new Map(prev.map((d) => [d.id, d]));
        return list.map((d) => (inFlightMoveIdsRef.current.has(d.id) && prevMap.has(d.id) ? prevMap.get(d.id)! : d));
      });
    }
  }, [dealsQuery.data, activePipelineId]);

  // 3. Optimistic Move Action with Single-Item Rollback & In-Flight Guard
  const moveDeal = async (
    dealId: string,
    targetStageId: string,
    targetStageName: string,
    lossReason?: string,
    lossReasonNote?: string,
    bidarLossReasonId?: string
  ): Promise<void> => {
    if (inFlightMoveIdsRef.current.has(dealId)) {
      return;
    }

    setErrorMessage(null);
    const previousDeal = localDeals.find((d) => d.id === dealId);
    if (previousDeal && previousDeal.pipelineStageId === targetStageId && !lossReason) {
      return;
    }

    inFlightMoveIdsRef.current.add(dealId);
    await queryClient.cancelQueries({ queryKey: queryKeys.deals.all });

    const targetStage = stages.find((s) => s.id === targetStageId || s.name === targetStageName);
    const stageValue = resolveEspoStageEnum(
      targetStage?.name || targetStageName,
      targetStage?.mappedStatus
    );

    // Optimistically update local board state
    setLocalDeals((prev) =>
      prev.map((d) =>
        d.id === dealId
          ? {
              ...d,
              pipelineStageId: targetStageId,
              stage: stageValue,
              ...(lossReason ? { lossReason, lossReasonNote } : {}),
            }
          : d
      )
    );

    try {
      const payload: Record<string, unknown> = {};
      if (targetStageId) {
        payload.pipelineStageId = targetStageId;
      }
      if (stageValue) {
        payload.stage = stageValue;
      }
      if (lossReason) {
        payload.lossReason = lossReason;
      }
      if (lossReasonNote) {
        payload.lossReasonNote = lossReasonNote;
      }
      if (bidarLossReasonId) payload.bidarLossReasonId = bidarLossReasonId;

      await apiClient.patch(`/Opportunity/${dealId}`, payload);
      queryClient.invalidateQueries({ queryKey: queryKeys.deals.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    } catch (err: unknown) {
      // Single-item rollback on failure
      if (previousDeal) {
        setLocalDeals((prev) => prev.map((d) => (d.id === dealId ? previousDeal : d)));
      }
      setErrorMessage('خطا در انتقال معامله. تغییرات بازگردانده شد.');
      throw err;
    } finally {
      inFlightMoveIdsRef.current.delete(dealId);
    }
  };

  const refetch = async () => {
    const [, dRes] = await Promise.all([pipelineQuery.refetch(), dealsQuery.refetch(), tasksQuery.refetch(), callsQuery.refetch(), meetingsQuery.refetch()]);
    if (dRes.data?.list) {
      const list =
        activePipelineId && activePipelineId !== 'default'
          ? dRes.data.list.filter((d) => !d.pipelineId || d.pipelineId === activePipelineId)
          : dRes.data.list;
      setLocalDeals(list);
    }
  };

  const clearError = () => {
    setErrorMessage(null);
  };

  const activeTasks = [...(tasksQuery.data?.list || []), ...(callsQuery.data?.list || []), ...(meetingsQuery.data?.list || [])];
  const enrichedDeals = localDeals.map((deal) => {
    const stage = stages.find((item) => item.id === deal.pipelineStageId);
    const pipeline = pipelines.find((item) => item.id === (deal.pipelineId || activePipelineId)) || activePipeline;
    const globalStaleDays = pipeline?.globalStaleDays ?? null;
    // §1: three-tier staleness when the client can compute it; otherwise preserve
    // the server-computed rottenness (e.g. mocked stages without thresholds).
    const hasThresholds = Boolean(deal.lastActivityAt) && (Boolean(stage?.rottenDays) || Boolean(stage?.staleDays) || Boolean(globalStaleDays));
    const staleState: StaleState = hasThresholds
      ? getStaleState(deal.lastActivityAt ?? null, stage?.rottenDays ?? null, stage?.staleDays ?? null, globalStaleDays, stage?.mappedStatus || deal.stage)
      : 'fresh';
    const parsedActivity = parseActivityDate(deal.lastActivityAt);
    return {
      ...deal,
      staleState,
      isRotten: hasThresholds ? staleState !== 'fresh' : Boolean(deal.isRotten),
      daysSinceLastActivity: deal.daysSinceLastActivity ?? (parsedActivity ? daysSinceTehranDay(parsedActivity) : undefined),
      nextActivityAt: getNextActivityDate(deal.id, activeTasks),
    };
  });

  return {
    deals: enrichedDeals,
    stages,
    pipelines,
    selectedPipelineId: activePipelineId,
    setSelectedPipelineId,
    isLoading: (dealsQuery.isLoading && localDeals.length === 0) || (pipelineQuery.isLoading && pipelines.length === 0),
    isError: dealsQuery.isError || pipelineQuery.isError,
    error: errorMessage || (dealsQuery.error instanceof Error ? dealsQuery.error.message : null),
    moveDeal,
    refetch,
    clearError,
  };
}

export default useKanbanDeals;
