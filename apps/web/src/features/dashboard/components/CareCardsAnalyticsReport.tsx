import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../../lib/api-client';
import { toPersianDigits } from '../../../lib/iran-format';
import { usePermissions } from '../../auth/usePermissions';

export type CareCardReportRecord = { id: string; status?: string; priority?: string; assignedUserId?: string; assignedUserName?: string; teamsIds?: string[]; dateEnd?: string; createdAt?: string; modifiedAt?: string };
export type CareCardFilters = { assignedUserId?: string; teamId?: string; dateFrom?: string | null; dateTo?: string | null; priority?: string };

export function buildCareCardMetrics(cards: CareCardReportRecord[], filters: CareCardFilters = {}) {
  const filtered = cards.filter((card) => (!filters.assignedUserId || card.assignedUserId === filters.assignedUserId)
    && (!filters.teamId || card.teamsIds?.includes(filters.teamId))
    && (!filters.priority || card.priority === filters.priority)
    && (!filters.dateFrom || (card.createdAt || '') >= filters.dateFrom)
    && (!filters.dateTo || (card.createdAt || '').slice(0, 10) <= filters.dateTo.slice(0, 10)));
  const byStatus: Record<string, number> = {};
  const byPriority: Record<string, number> = {};
  const byAssignee: Record<string, number> = {};
  const closedDays: number[] = [];
  let overdueOpenCount = 0;
  filtered.forEach((card) => {
    const status = card.status || 'Unknown'; const priority = card.priority || 'Unknown';
    byStatus[status] = (byStatus[status] || 0) + 1;
    byPriority[priority] = (byPriority[priority] || 0) + 1;
    const assignee = card.assignedUserName || 'بدون مسئول';
    byAssignee[assignee] = (byAssignee[assignee] || 0) + 1;
    if (status !== 'Closed' && card.dateEnd && card.dateEnd < new Date().toISOString().slice(0, 10)) overdueOpenCount++;
    if (status === 'Closed' && card.createdAt && card.modifiedAt) {
      const delta = (Date.parse(card.modifiedAt) - Date.parse(card.createdAt)) / 86400000;
      if (Number.isFinite(delta)) closedDays.push(Math.max(0, delta));
    }
  });
  return { total: filtered.length, byStatus, byPriority, byAssignee, overdueOpenCount, averageClosedDays: closedDays.length ? Math.round(closedDays.reduce((sum, days) => sum + days, 0) / closedDays.length * 10) / 10 : null };
}

export const CareCardsAnalyticsReport: React.FC<{ filters?: CareCardFilters }> = ({ filters = {} }) => {
  const [priority, setPriority] = React.useState(filters.priority || '');
  const { canReadCareCards, isLoading: permissionsLoading } = usePermissions();
  const { data, isLoading, isError } = useQuery<{ list: CareCardReportRecord[] }>({
    queryKey: ['reports', 'care-cards'],
    queryFn: () => apiClient.get('/BidarCareCard?maxSize=200'),
    enabled: canReadCareCards,
  });
  const metrics = buildCareCardMetrics(data?.list || [], { ...filters, priority });
  if (permissionsLoading) return <section aria-label="گزارش کارت‌ها"><h2>گزارش کارت‌ها</h2><p role="status">در حال بررسی دسترسی…</p></section>;
  if (!canReadCareCards) return <section aria-label="گزارش کارت‌ها"><h2>گزارش کارت‌ها</h2><p>دسترسی مشاهده کارت‌ها برای نقش شما فعال نیست.</p></section>;
  if (isLoading) return <section aria-label="گزارش کارت‌ها"><h2>گزارش کارت‌ها</h2><p role="status">در حال بارگذاری کارت‌ها…</p></section>;
  if (isError) return <section aria-label="گزارش کارت‌ها"><h2>گزارش کارت‌ها</h2><p role="alert">گزارش کارت‌ها در دسترس نیست.</p></section>;
  return <section aria-label="گزارش کارت‌ها" className="space-y-3 rounded-xl border bg-white p-4 dark:bg-slate-900">
    <header className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">گزارش کارت‌ها · {toPersianDigits(metrics.total)} کارت ورودی</h2><label className="text-xs">اولویت<select aria-label="اولویت کارت‌ها در گزارش" value={priority} onChange={(event) => setPriority(event.target.value)} className="ms-2 rounded border p-1"><option value="">همه</option><option value="Urgent">فوری</option><option value="High">زیاد</option><option value="Normal">معمولی</option><option value="Low">کم</option></select></label></header>
    <div className="grid gap-3 sm:grid-cols-3">
      <div><h3 className="text-xs font-semibold">وضعیت کارت‌ها</h3><ul>{Object.entries(metrics.byStatus).map(([status, count]) => <li key={status} className="flex justify-between border-b py-1 text-xs"><span>{status}</span><strong>{toPersianDigits(count)}</strong></li>)}</ul></div>
      <div><h3 className="text-xs font-semibold">اولویت کارت‌ها</h3><ul>{Object.entries(metrics.byPriority).map(([priority, count]) => <li key={priority} className="flex justify-between border-b py-1 text-xs"><span>{priority}</span><strong>{toPersianDigits(count)}</strong></li>)}</ul></div>
      <div><h3 className="text-xs font-semibold">عملکرد تیم</h3><ul>{Object.entries(metrics.byAssignee).map(([assignee, count]) => <li key={assignee} className="flex justify-between border-b py-1 text-xs"><span>{assignee}</span><strong>{toPersianDigits(count)}</strong></li>)}</ul></div>
    </div>
    <p className="text-xs text-slate-600">میانگین زمان بستن: {metrics.averageClosedDays === null ? '—' : `${toPersianDigits(metrics.averageClosedDays)} روز`} · کارت باز معوق: {toPersianDigits(metrics.overdueOpenCount)}</p>
  </section>;
};
