/**
 * BidarCRM - ReportsPage Component
 *
 * Comprehensive sales performance & analytics reporting center:
 * - Conversion Funnel analysis (قیف فروش)
 * - Top Sales Reps Leaderboard (کارشناسان برتر فروش)
 * - Lead Acquisition Sources Breakdown (کانال‌های ورودی سرنخ)
 * - Deal Loss Reasons Analysis (دلایل شکست معاملات)
 * - Sales Velocity & Cycle Time (سرعت فروش و طول چرخه)
 * - Jalali period filters (ماه جاری، ماه گذشته، فصل جاری، سال جاری)
 * - Persian CSV Report Export
 * - Clean Didar styling with dark/light mode adaptation
 */

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Download,
  RefreshCw,
  AlertCircle,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { apiClient } from '../lib/api-client';
import { downloadCsvBlob } from '../lib/url';
import { DashboardSummary } from '../types/espocrm';
import { toPersianDigits, formatCurrency } from '../lib/iran-format';
import { SalesFunnelChart } from '../features/dashboard/components/SalesFunnelChart';
import { LossReasonsWidget } from '../features/dashboard/components/LossReasonsWidget';
import { TopSalesRepsWidget } from '../features/dashboard/components/TopSalesRepsWidget';
import { LeadSourcesWidget } from '../features/dashboard/components/LeadSourcesWidget';
import { LeadSourceSalesReport } from '../features/dashboard/components/LeadSourceSalesReport';
import { LossReasonSalesReport } from '../features/dashboard/components/LossReasonSalesReport';
import { jalaliDateToIsoDate } from '../lib/jalali';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { ActivityWorkingHoursReport } from '../features/dashboard/components/ActivityWorkingHoursReport';
import { CareCardsAnalyticsReport } from '../features/dashboard/components/CareCardsAnalyticsReport';
import { DealAnalyticsReports } from '../features/dashboard/components/DealAnalyticsReports';

const REPORT_PERIODS = [
  { id: 'current_year', label: 'سال جاری' },
  { id: 'current_month', label: 'ماه جاری' },
  { id: 'last_month', label: 'ماه گذشته' },
  { id: 'current_quarter', label: 'فصل جاری' },
];

export const ReportsPage: React.FC = () => {
  const [period, setPeriod] = useState<string>('current_month');
  const [indicatorMode, setIndicatorMode] = useState<'count' | 'amount'>('count');
  const [showAllIndicators, setShowAllIndicators] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [currencyCode, setCurrencyCode] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [pipelineId, setPipelineId] = useState('');
  const [jalaliFrom, setJalaliFrom] = useState('');
  const [jalaliTo, setJalaliTo] = useState('');

  const activeFilterCount = [assignedUserId, teamId, pipelineId, currencyCode, jalaliFrom || jalaliTo].filter(Boolean).length;
  const clearAllFilters = () => {
    setAssignedUserId('');
    setTeamId('');
    setPipelineId('');
    setCurrencyCode('');
    setJalaliFrom('');
    setJalaliTo('');
  };
  const { data: usersData } = useQuery<{ list: Array<{ id: string; name: string; userName?: string }> }>({
    queryKey: ['report-users'], queryFn: () => apiClient.get('/User?maxSize=200&orderBy=name&order=asc'), staleTime: 1000 * 60 * 5,
  });
  const { data: teamsData } = useQuery<{ list: Array<{ id: string; name: string }> }>({
    queryKey: ['report-teams'], queryFn: () => apiClient.get('/Team?maxSize=200&orderBy=name&order=asc'), staleTime: 1000 * 60 * 5,
  });
  const { data: pipelinesData } = useQuery<{ list: Array<{ id: string; name: string }> }>({
    queryKey: ['report-pipelines'], queryFn: () => apiClient.get('/Pipeline?maxSize=200&orderBy=name&order=asc'), staleTime: 1000 * 60 * 5,
  });
  const { data: currenciesData } = useQuery<{ list: Array<{ id: string; code: string; name: string; isActive: boolean }> }>({
    queryKey: ['currencies', 'active'], queryFn: () => apiClient.get('/BidarCurrency?maxSize=200'), staleTime: 1000 * 60 * 5,
  });
  const dateFrom = jalaliFrom ? jalaliDateToIsoDate(jalaliFrom) : null;
  const dateTo = jalaliTo ? jalaliDateToIsoDate(jalaliTo) : null;
  const invalidCustomRange = Boolean(jalaliFrom || jalaliTo) && (!jalaliFrom || !jalaliTo || !dateFrom || !dateTo || dateFrom > dateTo);

  const { data, isError, error, refetch, isFetching } = useQuery<DashboardSummary>({
    queryKey: ['reports', 'summary', period, currencyCode, assignedUserId, teamId, pipelineId, jalaliFrom, jalaliTo],
    enabled: !invalidCustomRange,
    queryFn: () => apiClient.get<DashboardSummary>('/BidarDashboard/summary', { params: { ...(dateFrom && dateTo ? { dateFrom, dateTo } : { jalaliPeriod: period }), ...(currencyCode ? { currencyCode } : {}), ...(assignedUserId ? { assignedUserId } : {}), ...(teamId ? { teamId } : {}), ...(pipelineId ? { pipelineId } : {}) } }),
  });

  const summary = data || {
    openCount: 0,
    openAmount: 0,
    wonCount: 0,
    wonAmount: 0,
    rottenCount: 0,
    overdueActivitiesCount: 0,
    conversionRate: 0,
    avgSalesCycleDays: 0,
    funnelStages: [],
    lossReasonsBreakdown: [],
    topSalesReps: [],
    leadSourceBreakdown: [],
  };

  const lostCount = (summary.lossReasonsBreakdown || []).reduce((total, item) => total + item.count, 0);
  const lostAmount = (summary.lossReasonsBreakdown || []).reduce((total, item) => total + item.amount, 0);
  const sourceTotal = (summary.leadSourceBreakdown || []).reduce((total, item) => total + item.count, 0);
  const sourceAmount = (summary.leadSourceBreakdown || []).reduce((total, item) => total + item.amount, 0);
  const indicators = [
    { title: 'معاملات ورودی', value: summary.openCount + summary.wonCount + lostCount, amount: summary.openAmount + summary.wonAmount + lostAmount },
    { title: 'فروش موفق', value: summary.wonCount, amount: summary.wonAmount },
    { title: 'معاملات شکست خورده', value: lostCount, amount: lostAmount },
    { title: 'نحوه پخش معاملات ورودی', value: sourceTotal, amount: sourceAmount },
    { title: 'بهترین فروشنده‌ها', value: summary.topSalesReps?.length || 0, detail: summary.topSalesReps?.[0]?.userName || 'داده‌ای ثبت نشده' },
    { title: 'اصلی‌ترین دلایل شکست', value: lostCount, detail: summary.lossReasonsBreakdown?.[0]?.label || 'دلیلی ثبت نشده' },
    { title: 'معاملات ورودی در مراحل کاریز', value: summary.funnelStages?.length || 0, amount: summary.openAmount },
    { title: 'نرخ و سرعت تبدیل', value: summary.conversionRate || 0, detail: `${toPersianDigits(summary.avgSalesCycleDays || 0)} روز میانگین` , suffix: '٪' },
    { title: 'تعداد مشتری ناراضی از همکاران', value: null, detail: 'برای محاسبه به داده نظرسنجی نیاز است' },
    { title: 'بهترین شیوه‌های آشنایی', value: summary.leadSourceBreakdown?.[0]?.count || 0, detail: summary.leadSourceBreakdown?.[0]?.label || 'منبعی ثبت نشده' },
    { title: 'فعالیت‌های انجام شده', value: summary.completedActivitiesCount ?? null, detail: summary.completedActivitiesCount === undefined ? 'دادهٔ فعالیت تکمیل‌شده در دسترس نیست' : 'فعالیت‌های تکمیل‌شده در بازه' },
    { title: 'فعال‌ترین همکاران', value: summary.activeActivityUsersCount ?? null, detail: summary.activeActivityUsersCount === undefined ? 'دادهٔ فعالیت همکاران در دسترس نیست' : 'همکار دارای فعالیت در بازه' },
  ];

  const handleExportCsv = async () => {
    try {
      await downloadCsvBlob(
        '/BidarExport/Opportunity',
        `opportunities-${period}-${new Date().toISOString().slice(0, 10)}.csv`,
        { params: { ...(dateFrom && dateTo ? { dateFrom, dateTo } : { period }), ...(currencyCode ? { currencyCode } : {}), ...(assignedUserId ? { assignedUserId } : {}), ...(pipelineId ? { pipelineId } : {}), ...(teamId ? { teamId } : {}) } }
      );
    } catch (err) {
      console.error('Failed to export reports CSV:', err);
    }
  };

  return (
    <div className="space-y-6 flex flex-col h-full" dir="rtl">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              گزارش‌ها و تحلیل فروش
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              تحلیل قیف تبدیل، عملکرد کارشناسان، کانال‌های ورودی و نرخ بازدهی کاریز
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* Period Tabs */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-medium">
            {REPORT_PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer font-semibold ${
                  period === p.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Progressive Disclosure Filter Toggle */}
          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
              filtersOpen || activeFilterCount > 0
                ? 'border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>فیلترها</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-emerald-600 text-white px-1.5 py-0.5 text-[10px] font-bold">
                {toPersianDigits(activeFilterCount)}
              </span>
            )}
          </button>

          {/* Export Button */}
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-xs font-medium transition cursor-pointer"
            title="خروجی اکسل و CSV گزارش"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">خروجی CSV</span>
          </button>

          <button
            type="button"
            onClick={() => refetch()}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl transition cursor-pointer"
            title="به‌روزرسانی"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Collapsible Filter Panel with Jalali DatePicker & Dark Mode */}
      {filtersOpen && (
        <section
          aria-label="فیلترهای پیشرفته گزارش"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">فیلترهای گزارش</span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                پاک کردن همه
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>کارشناس گزارش</span>
              <select
                aria-label="فیلتر کارشناس گزارش"
                value={assignedUserId}
                onChange={(event) => setAssignedUserId(event.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">همه کاربران</option>
                {(usersData?.list || []).map((user) => (
                  <option key={user.id} value={user.id}>{user.name || user.userName || user.id}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>گروه گزارش</span>
              <select
                aria-label="فیلتر گروه گزارش"
                value={teamId}
                onChange={(event) => setTeamId(event.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">همه گروه‌ها</option>
                {(teamsData?.list || []).map((team) => (
                  <option key={team.id} value={team.id}>{team.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>کاریز گزارش</span>
              <select
                aria-label="فیلتر کاریز گزارش"
                value={pipelineId}
                onChange={(event) => setPipelineId(event.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">همه فروش‌ها</option>
                {(pipelinesData?.list || []).map((pipeline) => (
                  <option key={pipeline.id} value={pipeline.id}>{pipeline.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>ارز گزارش</span>
              <select
                aria-label="ارز گزارش"
                value={currencyCode}
                onChange={(event) => setCurrencyCode(event.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">همه ارزها</option>
                {(currenciesData?.list || []).filter((currency) => currency.isActive).map((currency) => (
                  <option key={currency.id} value={currency.code}>{currency.code} · {currency.name}</option>
                ))}
              </select>
            </label>
            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span className="block">از تاریخ جلالی</span>
              <JalaliDateInput
                ariaLabel="شروع بازه جلالی گزارش"
                format="jalali"
                placeholder="۱۴۰۵/۰۱/۰۱"
                value={jalaliFrom}
                onChange={setJalaliFrom}
              />
            </div>
            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span className="block">تا تاریخ جلالی</span>
              <JalaliDateInput
                ariaLabel="پایان بازه جلالی گزارش"
                format="jalali"
                placeholder="۱۴۰۵/۱۲/۲۹"
                value={jalaliTo}
                onChange={setJalaliTo}
              />
            </div>
          </div>
        </section>
      )}

      {invalidCustomRange && <p role="alert" className="text-xs text-rose-700">برای بازهٔ دلخواه، تاریخ شروع و پایان معتبر را به شکل سال/ماه/روز جلالی وارد کنید.</p>}

      <section id="reports-indicators" aria-label="نشانگر گزارش‌ها" className="space-y-3">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">نشانگر</h2>
          <div className="flex gap-2">
            <button type="button" aria-pressed={indicatorMode === 'count'} onClick={() => setIndicatorMode('count')} className="rounded-lg border px-3 py-1.5 text-xs">تعداد</button>
            <button type="button" aria-pressed={indicatorMode === 'amount'} onClick={() => setIndicatorMode('amount')} className="rounded-lg border px-3 py-1.5 text-xs">مبلغ</button>
            <button type="button" onClick={() => setShowAllIndicators((value) => !value)} className="rounded-lg border px-3 py-1.5 text-xs">{showAllIndicators ? 'کمتر' : 'بیشتر'}</button>
          </div>
        </header>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {indicators.slice(0, showAllIndicators ? 12 : 6).map((indicator) => (
            <article key={indicator.title} className="rounded-xl border bg-white p-4 shadow-sm dark:bg-slate-900">
              <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300">{indicator.title}</h3>
              <p className="mt-2 text-xl font-bold tabular-nums">{indicatorMode === 'amount' && indicator.amount !== undefined ? formatCurrency(indicator.amount) : indicator.value === null ? '—' : `${toPersianDigits(indicator.value)}${indicator.suffix || ''}`}</p>
              {indicator.detail && <p className="mt-1 text-[11px] text-slate-500">{indicator.detail}</p>}
              <a href={['اصلی‌ترین دلایل شکست', 'بهترین شیوه‌های آشنایی'].includes(indicator.title) ? '#reports-sales' : ['فعالیت‌های انجام شده', 'فعال‌ترین همکاران'].includes(indicator.title) ? '#reports-activities' : indicator.title === 'بهترین فروشنده‌ها' ? '#reports-cards' : '#reports-deals'} className="mt-2 inline-block text-xs text-emerald-700 hover:underline">نمودار کامل</a>
            </article>
          ))}
        </div>
      </section>

      <nav aria-label="بخش‌های مرکز گزارش" className="flex flex-wrap gap-2 rounded-xl border bg-white p-2 dark:bg-slate-900">
        {[['#reports-indicators', 'نشانگر'], ['#reports-deals', 'تحلیل معاملات'], ['#reports-sales', 'تحلیل فروش'], ['#reports-activities', 'تحلیل فعالیت‌ها'], ['#reports-cards', 'گزارشات کارت‌ها']].map(([href, label]) => <a key={href} href={href} className="rounded-lg border px-3 py-1.5 text-xs hover:bg-slate-50">{label}</a>)}
      </nav>

      {isError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
          <span>{error instanceof Error ? error.message : 'خطا در بارگذاری گزارش‌ها'}</span>
        </div>
      )}

      {/* KPI Velocity & Conversion Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Won Revenue */}
        <div className="report-card font-vazirmatn bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-1">
          <span className="text-xs text-slate-500">درآمد محقق‌شده در بازه</span>
          <div className="kpi-value text-xl font-bold text-emerald-600 dark:text-emerald-400 font-vazirmatn tabular-nums">
            {formatCurrency(summary.wonAmount)}
          </div>
          <span className="text-[11px] text-slate-400">{toPersianDigits(summary.wonCount)} معامله نهایی‌شده</span>
        </div>

        {/* Conversion Rate */}
        <div className="report-card font-vazirmatn bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-1">
          <span className="text-xs text-slate-500">نرخ تبدیل نهایی فروش</span>
          <div className="kpi-value text-xl font-bold text-teal-600 dark:text-teal-400 font-vazirmatn tabular-nums" dir="rtl">
            {toPersianDigits(summary.conversionRate ?? 0)}٪
          </div>
          <span className="text-[11px] text-slate-400">نسبت برنده به کل بسته شده</span>
        </div>

        {/* Sales Cycle */}
        <div className="report-card font-vazirmatn bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-1">
          <span className="text-xs text-slate-500">طول میانگین چرخه فروش</span>
          <div className="kpi-value text-xl font-bold text-indigo-600 dark:text-indigo-400 font-vazirmatn tabular-nums" dir="rtl">
            {toPersianDigits(summary.avgSalesCycleDays ?? 0)} روز
          </div>
          <span className="text-[11px] text-slate-400">سرعت تبدیل سرنخ به وجه نقد</span>
        </div>

        {/* Active Pipeline Deals */}
        <div className="report-card font-vazirmatn bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-1">
          <span className="text-xs text-slate-500">معاملات فعال در کاریز</span>
          <div className="kpi-value text-xl font-bold text-slate-800 dark:text-slate-100 font-vazirmatn tabular-nums">
            {formatCurrency(summary.openAmount)}
          </div>
          <span className="text-[11px] text-slate-400">{toPersianDigits(summary.openCount)} فرصت در جریان</span>
        </div>
      </div>

      {/* Primary Analytics Grid: Funnel & Loss Reasons */}
      <div id="reports-deals" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <SalesFunnelChart stages={summary.funnelStages} />
          <LossReasonsWidget reasons={summary.lossReasonsBreakdown} />
        </div>

        <div className="space-y-6">
          <LeadSourcesWidget sources={summary.leadSourceBreakdown as any} />
        </div>
      </div>
      <DealAnalyticsReports trend={summary.dealsTrend} velocity={summary.conversionVelocity} salesByProduct={summary.salesByProduct} />

      {/* Top Sales Reps Performance Table */}
      <div>
        <TopSalesRepsWidget reps={summary.topSalesReps as any} />
      </div>
      <div id="reports-sales" className="space-y-6">
        <LeadSourceSalesReport sources={summary.leadSourceBreakdown || []} timeBreakdown={summary.leadSourceTimeBreakdown || []} />
        <LossReasonSalesReport analysis={summary.lossReasonAnalysis} analysisBySource={summary.lossReasonAnalysisBySource} />
      </div>
      <div id="reports-activities"><ActivityWorkingHoursReport byHour={summary.activitiesByWorkingHour} /></div>
      <div id="reports-cards"><CareCardsAnalyticsReport filters={{ assignedUserId, teamId, dateFrom, dateTo }} /></div>
    </div>
  );
};

export default ReportsPage;
