import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LeadsPage } from '../pages/LeadsPage';
import { ReportsPage } from '../pages/ReportsPage';
import { AccountsPage } from '../pages/AccountsPage';
import { apiClient } from '../lib/api-client';
import { safeExternalUrl } from '../lib/url';

const createTestClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

describe('Accounts, Leads & Reports Fixes (A3, B4, C2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('LeadsPage uses apiClient.getBlob instead of window.open for CSV export', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const getBlobSpy = vi
      .spyOn(apiClient, 'getBlob')
      .mockResolvedValue(new Blob(['id,name'], { type: 'text/csv' }));
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      list: [
        {
          id: 'lead-1',
          name: 'مریم رضایی',
          status: 'New',
          source: 'Web Site',
          phoneNumber: '09121234567',
        },
      ],
      total: 1,
    });
    const createObjSpy = vi.fn().mockReturnValue('blob:mock-lead');
    URL.createObjectURL = createObjSpy;
    URL.revokeObjectURL = vi.fn();

    const qc = createTestClient();
    render(
      <QueryClientProvider client={qc}>
        <LeadsPage />
      </QueryClientProvider>
    );

    const exportBtn = await screen.findByRole('button', { name: /خروجی/i });
    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(getBlobSpy).toHaveBeenCalledWith('/BidarExport/Lead');
    });
    expect(openSpy).not.toHaveBeenCalled();
    expect(createObjSpy).toHaveBeenCalled();
  });

  it('LeadsPage shows inline error banner instead of window.alert when 1-click convert fails', async () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      list: [
        {
          id: 'lead-1',
          name: 'مریم رضایی',
          status: 'New',
          source: 'Web Site',
          phoneNumber: '09121234567',
        },
      ],
      total: 1,
    });
    vi.spyOn(apiClient, 'post').mockRejectedValue(new Error('تبدیل با خطا مواجه شد'));

    const qc = createTestClient();
    render(
      <QueryClientProvider client={qc}>
        <LeadsPage />
      </QueryClientProvider>
    );

    const convertBtn = await screen.findByRole('button', { name: /تبدیل به معامله/i });
    fireEvent.click(convertBtn);

    expect(await screen.findByText('تبدیل با خطا مواجه شد')).toBeInTheDocument();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('ReportsPage uses apiClient.getBlob with period param instead of window.open', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const getBlobSpy = vi
      .spyOn(apiClient, 'getBlob')
      .mockResolvedValue(new Blob(['id,name'], { type: 'text/csv' }));
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      openCount: 1,
      openAmount: 1000,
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
    });
    URL.createObjectURL = vi.fn().mockReturnValue('blob:mock-rep');
    URL.revokeObjectURL = vi.fn();

    const qc = createTestClient();
    render(
      <QueryClientProvider client={qc}>
        <ReportsPage />
      </QueryClientProvider>
    );

    const exportBtn = await screen.findByRole('button', { name: /خروجی/i });
    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(getBlobSpy).toHaveBeenCalledWith('/BidarExport/Opportunity', {
        params: { period: 'current_month' },
      });
    });
    expect(openSpy).not.toHaveBeenCalled();
  });

  it('filters sales analytics by assigned user in the backend request', async () => {
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.startsWith('/User?')
      ? { list: [{ id: 'rep-1', name: 'سارا احمدی' }] }
      : { openCount: 0, openAmount: 0, wonCount: 0, wonAmount: 0, rottenCount: 0, overdueActivitiesCount: 0, conversionRate: 0, avgSalesCycleDays: 0, funnelStages: [], lossReasonsBreakdown: [], topSalesReps: [], leadSourceBreakdown: [], leadSourceTimeBreakdown: [] });
    const qc = createTestClient();
    render(<QueryClientProvider client={qc}><ReportsPage /></QueryClientProvider>);
    // Filters live behind the progressive-disclosure toggle — open it first.
    fireEvent.click(await screen.findByRole('button', { name: /فیلترها/ }));
    await screen.findByRole('option', { name: 'سارا احمدی' });
    fireEvent.change(await screen.findByLabelText('فیلتر کارشناس گزارش'), { target: { value: 'rep-1' } });
    await waitFor(() => expect(get).toHaveBeenCalledWith('/BidarDashboard/summary', expect.objectContaining({ params: expect.objectContaining({ assignedUserId: 'rep-1' }) })));
  });

  it('filters sales analytics by team membership in the backend request', async () => {
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.startsWith('/Team?')
      ? { list: [{ id: 'team-1', name: 'تیم فروش' }] }
      : { openCount: 0, openAmount: 0, wonCount: 0, wonAmount: 0, rottenCount: 0, overdueActivitiesCount: 0, conversionRate: 0, avgSalesCycleDays: 0, funnelStages: [], lossReasonsBreakdown: [], topSalesReps: [], leadSourceBreakdown: [], leadSourceTimeBreakdown: [] });
    const qc = createTestClient();
    render(<QueryClientProvider client={qc}><ReportsPage /></QueryClientProvider>);
    // Filters live behind the progressive-disclosure toggle — open it first.
    fireEvent.click(await screen.findByRole('button', { name: /فیلترها/ }));
    await screen.findByRole('option', { name: 'تیم فروش' });
    fireEvent.change(screen.getByLabelText('فیلتر گروه گزارش'), { target: { value: 'team-1' } });
    await waitFor(() => expect(get).toHaveBeenCalledWith('/BidarDashboard/summary', expect.objectContaining({ params: expect.objectContaining({ teamId: 'team-1' }) })));
  });

  it('sends a validated custom Jalali date range as Gregorian API boundaries', async () => {
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async () => ({ list: [], openCount: 0, openAmount: 0, wonCount: 0, wonAmount: 0, rottenCount: 0, overdueActivitiesCount: 0, conversionRate: 0, avgSalesCycleDays: 0, funnelStages: [], lossReasonsBreakdown: [], topSalesReps: [], leadSourceBreakdown: [], leadSourceTimeBreakdown: [] }));
    const qc = createTestClient();
    render(<QueryClientProvider client={qc}><ReportsPage /></QueryClientProvider>);
    // Date inputs live behind the progressive-disclosure toggle — open it first.
    fireEvent.click(await screen.findByRole('button', { name: /فیلترها/ }));
    fireEvent.change(screen.getByLabelText('شروع بازه جلالی گزارش'), { target: { value: '۱۴۰۴/۰۱/۰۱' } });
    fireEvent.change(screen.getByLabelText('پایان بازه جلالی گزارش'), { target: { value: '۱۴۰۴/۰۱/۳۱' } });
    await waitFor(() => expect(get).toHaveBeenCalledWith('/BidarDashboard/summary', expect.objectContaining({ params: expect.objectContaining({ dateFrom: '2025-03-21', dateTo: '2025-04-20' }) })));
  });

  it('AccountsPage wraps group filter bar with flex-wrap and renders safe external URLs', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      list: [
        {
          id: 'acc-1',
          name: 'شرکت امن',
          website: 'javascript:alert(1)',
        },
        {
          id: 'acc-2',
          name: 'شرکت معتبر',
          website: 'example.com',
        },
      ],
      total: 2,
    });

    const qc = createTestClient();
    const { container } = render(
      <QueryClientProvider client={qc}>
        <AccountsPage />
      </QueryClientProvider>
    );

    await screen.findByText('شرکت امن');
    const filterLabel = screen.getByText('فیلتر گروه:');
    expect(filterLabel.parentElement?.className).toContain('flex-wrap');
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();
    const validLink = container.querySelector('a[href="https://example.com"]');
    expect(validLink).not.toBeNull();
  });

  it('pins a company to the quick access list without activating the row', async () => {
    localStorage.clear();
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'acc-pin', name: 'شرکت سنجاق' }], total: 1 });
    const onSelectAccount = vi.fn();
    const qc = createTestClient();
    render(<QueryClientProvider client={qc}><AccountsPage onSelectAccount={onSelectAccount} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'سنجاق کردن شرکت سنجاق' }));
    expect(JSON.parse(localStorage.getItem('bidar_pinned_items') || '[]')).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'acc-pin', type: 'account', url: '/accounts/acc-pin' }),
    ]));
    expect(onSelectAccount).not.toHaveBeenCalled();
  });

  it('filters companies by the selected Persian initial', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'acc-a', name: 'سازه البرز' }, { id: 'acc-b', name: 'پارس افزار' }], total: 2 });
    const qc = createTestClient();
    render(<QueryClientProvider client={qc}><AccountsPage /></QueryClientProvider>);
    await screen.findByText('سازه البرز');
    fireEvent.click(screen.getByRole('button', { name: 'س' }));
    expect(screen.getByText('سازه البرز')).toBeInTheDocument();
    expect(screen.queryByText('پارس افزار')).not.toBeInTheDocument();
  });

  it('safeExternalUrl rejects javascript:, data:, control chars, and protocol-relative URLs', () => {
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(safeExternalUrl('  java\nscript:alert(1)')).toBeNull();
    expect(safeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeExternalUrl('//evil.com')).toBeNull();
    expect(safeExternalUrl('https://bidarcrm.ir/path')).toBe('https://bidarcrm.ir/path');
    expect(safeExternalUrl('bidarcrm.ir')).toBe('https://bidarcrm.ir');
  });
});
