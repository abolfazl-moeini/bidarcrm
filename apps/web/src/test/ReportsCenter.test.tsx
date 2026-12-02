import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReportsPage } from '../pages/ReportsPage';
import { apiClient } from '../lib/api-client';

vi.mock('../features/auth/usePermissions', () => ({ usePermissions: () => ({ canReadCareCards: true, isLoading: false }) }));

describe('Reports center indicator dashboard', () => {
  beforeEach(() => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/User?')) return { list: [] };
      if (url.startsWith('/Team?')) return { list: [] };
      if (url.startsWith('/Pipeline?')) return { list: [] };
      if (url.startsWith('/BidarCurrency?')) return { list: [] };
      if (url.startsWith('/BidarCareCard?')) return { list: [{ id: 'care-1', status: 'Closed', priority: 'High', createdAt: '2026-01-01', modifiedAt: '2026-01-03' }] };
      return { openCount: 3, openAmount: 300, wonCount: 2, wonAmount: 200, rottenCount: 1, overdueActivitiesCount: 4, completedActivitiesCount: 4, activeActivityUsersCount: 2, activitiesByWorkingHour: { 9: 2 }, conversionRate: 40, avgSalesCycleDays: 8, funnelStages: [], lossReasonsBreakdown: [], topSalesReps: [], leadSourceBreakdown: [], leadSourceTimeBreakdown: [] };
    });
  });

  it('renders all 12 named indicators in the reports dashboard', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><ReportsPage /></QueryClientProvider>);
    screen.getByRole('button', { name: 'بیشتر' }).click();
    for (const title of ['معاملات ورودی', 'فروش موفق', 'معاملات شکست خورده', 'نحوه پخش معاملات ورودی', 'بهترین فروشنده‌ها', 'اصلی‌ترین دلایل شکست', 'معاملات ورودی در مراحل کاریز', 'نرخ و سرعت تبدیل', 'تعداد مشتری ناراضی از همکاران', 'بهترین شیوه‌های آشنایی', 'فعالیت‌های انجام شده', 'فعال‌ترین همکاران']) {
      expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: 'تحلیل فعالیت‌ها' })).toHaveAttribute('href', '#reports-activities');
    expect(screen.getByRole('heading', { name: 'فعالیت‌ها بر اساس ساعات کاری' })).toBeInTheDocument();
    expect(await screen.findByText(/میانگین زمان بستن: ۲ روز/)).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/BidarCareCard?maxSize=200');
  });
});
