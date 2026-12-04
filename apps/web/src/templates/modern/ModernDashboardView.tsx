import React, { useState } from 'react';
import {
  Briefcase,
  BadgeCheck,
  Flame,
  Clock,
  RefreshCw,
  User,
  Columns3,
  Target,
  BarChart3,
  CalendarCheck,
  ArrowUpLeft,
} from 'lucide-react';
import { DashboardSummary, EspoUser } from '../../types/espocrm';
import { formatToman, toPersianDigits } from '../../lib/currency';
import { formatJalaliDate } from '../../lib/jalali';
import { SalesFunnelChart } from '../../features/dashboard/components/SalesFunnelChart';
import {
  PendingActivitiesWidget,
  PendingActivityItem,
} from '../../features/dashboard/components/PendingActivitiesWidget';
import { LossReasonsWidget } from '../../features/dashboard/components/LossReasonsWidget';
import { SalesGoalWidget } from '../../features/dashboard/components/SalesGoalWidget';
import { TopSalesRepsWidget } from '../../features/dashboard/components/TopSalesRepsWidget';
import { LeadSourcesWidget } from '../../features/dashboard/components/LeadSourcesWidget';
import { DashboardChecklist } from '../../features/dashboard/components/DashboardChecklist';

export interface ModernDashboardViewProps {
  summary: DashboardSummary;
  pendingActivities: PendingActivityItem[];
  users: EspoUser[];
  jalaliPeriod: string;
  setJalaliPeriod: (period: string) => void;
  assignedUserId: string;
  setAssignedUserId: (id: string) => void;
  isFetching: boolean;
  onRefetch: () => void;
  onNavigate?: (path: string) => void;
}

const JALALI_PERIODS = [
  { id: 'current_month', label: 'ماه جاری' },
  { id: 'last_month', label: 'ماه گذشته' },
  { id: 'current_quarter', label: 'فصل جاری' },
];

export const ModernDashboardView: React.FC<ModernDashboardViewProps> = ({
  summary,
  pendingActivities,
  users,
  jalaliPeriod,
  setJalaliPeriod,
  assignedUserId,
  setAssignedUserId,
  isFetching,
  onRefetch,
  onNavigate,
}) => {
  const [insightTab, setInsightTab] = useState<'funnel' | 'reps' | 'sources'>('funnel');
  const goalTarget = summary.goal?.targetValue ?? 100000000;
  const goalCurrent = summary.goal?.currentValue ?? summary.wonAmount ?? 0;

  return (
    <div className="space-y-6" dir="rtl" data-tour="dashboard" data-template-view="modern-dashboard">
      {/* Calm Command-First Hero Strip (No Heavy Box) */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            امروز · {formatJalaliDate(new Date())}
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">
            پیشخوان فروش بیدار
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 text-xs">
            {JALALI_PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setJalaliPeriod(p.id)}
                className={`px-3 py-1 rounded-lg transition cursor-pointer font-medium ${
                  jalaliPeriod === p.id
                    ? 'bg-slate-900 text-white dark:bg-emerald-600'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <select
              value={assignedUserId}
              onChange={(e) => setAssignedUserId(e.target.value)}
              className="pl-3 pr-8 py-1.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="">همه کارشناسان</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name || u.userName}
                </option>
              ))}
            </select>
            <User className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={onRefetch}
            disabled={isFetching}
            className="p-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition cursor-pointer"
            title="به‌روزرسانی داده‌ها"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Quick Launch Shortcuts Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { label: 'کاریز معاملات', path: '/kanban', icon: Columns3 },
          { label: 'سرنخ‌های جدید', path: '/leads', icon: Target },
          { label: 'برنامه فعالیت‌ها', path: '/activities', icon: CalendarCheck },
          { label: 'گزارش‌های تحلیلی', path: '/reports', icon: BarChart3 },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => onNavigate?.(item.path)}
              className="group flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-500/50 transition text-right cursor-pointer"
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                {item.label}
              </span>
              <ArrowUpLeft className="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-600 transition" />
            </button>
          );
        })}
      </div>

      <DashboardChecklist onNavigate={onNavigate} />

      {/* Asymmetric Split Workspace: Primary Metrics + Focused Today Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Main Column (8 cols) */}
        <div className="xl:col-span-8 space-y-6">
          {/* Clean Horizontal KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>معاملات باز</span>
                <Briefcase className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                {formatToman(summary.openAmount)}
              </div>
              <div className="text-[11px] text-slate-400">{toPersianDigits(summary.openCount)} معامله</div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>درآمد محقق‌شده</span>
                <BadgeCheck className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {formatToman(summary.wonAmount)}
              </div>
              <div className="text-[11px] text-slate-400">{toPersianDigits(summary.wonCount)} موفق</div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>معاملات پوسیده</span>
                <Flame className="w-4 h-4 text-rose-500" />
              </div>
              <div className="text-lg font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                {toPersianDigits(summary.rottenCount)}
              </div>
              <div className="text-[11px] text-slate-400">نیازمند اقدام فوری</div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>فعالیت‌های معوق</span>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-lg font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {toPersianDigits(summary.overdueActivitiesCount)}
              </div>
              <div className="text-[11px] text-slate-400">نرخ تبدیل {toPersianDigits(summary.conversionRate ?? 0)}٪</div>
            </div>
          </div>

          {/* Goal Bar */}
          <SalesGoalWidget
            goalName={summary.goal?.name || 'هدف فروش ماهانه'}
            targetAmount={goalTarget}
            currentAmount={goalCurrent}
          />

          {/* Focused Tabbed Analytics (eliminates visual clutter) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 text-xs">
                {([
                  ['funnel', 'قیف فروش'],
                  ['reps', 'کارشناسان برتر'],
                  ['sources', 'کانال‌های ورودی'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setInsightTab(id)}
                    className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                      insightTab === id
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-400">
                میانگین چرخه فروش: {toPersianDigits(summary.avgSalesCycleDays ?? 0)} روز
              </span>
            </div>

            {insightTab === 'funnel' && <SalesFunnelChart stages={summary.funnelStages} />}
            {insightTab === 'reps' && <TopSalesRepsWidget reps={summary.topSalesReps as any} />}
            {insightTab === 'sources' && <LeadSourcesWidget sources={summary.leadSourceBreakdown as any} />}
          </div>
        </div>

        {/* Focused Left Action Column (4 cols) */}
        <div className="xl:col-span-4 space-y-5">
          <PendingActivitiesWidget activities={pendingActivities} onNavigate={onNavigate} />
          <LossReasonsWidget reasons={summary.lossReasonsBreakdown} />
        </div>
      </div>
    </div>
  );
};

export default ModernDashboardView;
