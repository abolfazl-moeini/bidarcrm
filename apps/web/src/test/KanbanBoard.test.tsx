import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { KanbanPage } from '../pages/KanbanPage';
import { resolveEspoStageEnum } from '../features/kanban/hooks/useKanbanDeals';
import { apiClient, ApiError } from '../lib/api-client';
import { Opportunity, PipelineStage } from '../types/espocrm';
import { usePermissions } from '../features/auth/usePermissions';

vi.mock('../features/auth/usePermissions', () => ({ usePermissions: vi.fn() }));

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('KanbanBoard Component & Deal Drag-and-Drop Operations', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(usePermissions).mockReturnValue({ canExport: true, canImport: true, canMassUpdate: true, canEditOpportunity: true, canEditActivities: true, canEditCareCards: true, canReadCareCards: true, canReassignOpportunity: true, canReadDealAmount: true, isLoading: false });
  });
  afterEach(() => vi.unstubAllGlobals());

  const mockStages: PipelineStage[] = [
    { id: 'stage-1', name: 'سرنخ جدید', order: 1, color: '#6366f1' },
    { id: 'stage-2', name: 'مذاکره اولیه', order: 2, color: '#3b82f6' },
    { id: 'stage-3', name: 'پیش‌نویس قرارداد', order: 3, color: '#10b981' },
  ];

  const mockDeals: Opportunity[] = [
    {
      id: 'deal-1',
      name: 'فروش تجهیزات شبکه',
      amount: 35000000,
      pipelineStageId: 'stage-1',
      stage: 'سرنخ جدید',
      accountName: 'شرکت فناوران آریا',
      contactName: 'رضا کمالی',
      lastActivityAt: '2026-11-20T10:00:00.000Z',
      daysSinceLastActivity: 2,
    },
    {
      id: 'deal-2',
      name: 'تمدید پشتیبانی سالانه',
      amount: 50000000,
      pipelineStageId: 'stage-2',
      stage: 'مذاکره اولیه',
      accountName: 'بیمه سلامت',
      contactName: 'مریم حسینی',
      lastActivityAt: '2026-11-21T14:30:00.000Z',
      daysSinceLastActivity: 1,
    },
  ];

  it('renders stages columns with count badges and aggregated amount values', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('Pipeline')) {
        return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] };
      }
      return { list: mockDeals, total: 2 };
    });

    renderWithClient(<KanbanPage />);

    await waitFor(() => {
      expect(screen.getByText('سرنخ جدید')).toBeInTheDocument();
      expect(screen.getByText('مذاکره اولیه')).toBeInTheDocument();
      expect(screen.getByText('پیش‌نویس قرارداد')).toBeInTheDocument();
    });

    // Check deal amounts formatted in Tomans
    expect(screen.getAllByText(/۳۵,۰۰۰,۰۰۰ تومان/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/۵۰,۰۰۰,۰۰۰ تومان/).length).toBeGreaterThan(0);

    // Check stage summary headers
    const stage1Column = screen.getByTestId('kanban-column-stage-1');
    expect(stage1Column).toHaveTextContent('۱ معامله');

    const stage2Column = screen.getByTestId('kanban-column-stage-2');
    expect(stage2Column).toHaveTextContent('۱ معامله');

    const stage3Column = screen.getByTestId('kanban-column-stage-3');
    expect(stage3Column).toHaveTextContent('۰ معامله');
  });

  it('shows four clickable deal KPI cards and filters the list by winning status', async () => {
    const outcomes = [
      { ...mockDeals[0]!, id: 'won-1', name: 'فروش برنده', stage: 'Closed Won', amount: 2000000 },
      { ...mockDeals[1]!, id: 'lost-1', name: 'فروش ناموفق', stage: 'Closed Lost', amount: 500000 },
      { ...mockDeals[1]!, id: 'open-1', name: 'فروش جاری', stage: 'Negotiation', amount: 1000000 },
    ];
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('/Pipeline?')) return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] };
      if (url.includes('/PipelineStage')) return { list: mockStages };
      if (url.includes('/Opportunity')) return { list: outcomes, total: outcomes.length };
      return { list: [] };
    });
    renderWithClient(<KanbanPage />);
    fireEvent.click(await screen.findByTestId('view-tab-list'));
    expect(screen.getByRole('button', { name: /معامله جاری/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /معامله ناموفق/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /معامله موفق/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /تعداد کل/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /معامله موفق/ }));
    expect(await screen.findByRole('button', { name: 'فروش برنده' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'فروش ناموفق' })).not.toBeInTheDocument();
  });

  it('renders deal cards with customer and financial information', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('Pipeline')) {
        return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] };
      }
      return { list: mockDeals, total: 2 };
    });

    renderWithClient(<KanbanPage />);

    await waitFor(() => {
      expect(screen.getByText('فروش تجهیزات شبکه')).toBeInTheDocument();
    });

    expect(screen.getByText('شرکت فناوران آریا')).toBeInTheDocument();
    expect(screen.getByText('تمدید پشتیبانی سالانه')).toBeInTheDocument();
    expect(screen.getByText('بیمه سلامت')).toBeInTheDocument();
  });

  it('opens the transfer flow when a deal is dropped into the other-pipeline zone', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/Pipeline') return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }, { id: 'pipe-2', name: 'تمدید' }] };
      if (url.includes('/PipelineStage')) return { list: [{ id: 'stage-target', name: 'تمدید نهایی', mappedStatus: 'Proposal' }] };
      if (url.includes('/Opportunity')) return { list: mockDeals, total: mockDeals.length };
      return { list: [], total: 0 };
    });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'deal-1' });
    renderWithClient(<KanbanPage />);
    const zone = await screen.findByTestId('pipeline-transfer-dropzone');
    fireEvent.drop(zone, { dataTransfer: { getData: (key: string) => key === 'application/x-bidar-deal' ? 'deal-1' : '' } });
    await screen.findByRole('dialog', { name: 'انتقال به کاریز دیگر' });
    await screen.findByRole('option', { name: 'تمدید نهایی' });
    fireEvent.click(screen.getByRole('button', { name: 'منتقل شود' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarOpportunity/deal-1/movePipeline', { targetPipelineId: 'pipe-2', targetStageId: 'stage-target' }));
  });

  it('opens a deal-linked activity form from the card quick action', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('Pipeline')) return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] };
      return { list: mockDeals, total: mockDeals.length };
    });
    renderWithClient(<KanbanPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'ثبت فعالیت بعدی برای فروش تجهیزات شبکه' }));
    expect(await screen.findByRole('dialog', { name: 'ثبت فعالیت جدید' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('عنوان کار یا فعالیت را وارد کنید...')).toHaveValue('پیگیری فروش تجهیزات شبکه');
  });

  it('filters Kanban deals by the assigned user and exposes a clear all option', async () => {
    const assignedDeals = mockDeals.map((deal, index) => ({ ...deal, assignedUserId: `user-${index + 1}`, assignedUserName: index ? 'مریم' : 'رضا' }));
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('Pipeline')) return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] };
      return { list: assignedDeals, total: assignedDeals.length };
    });
    renderWithClient(<KanbanPage />);
    await screen.findByText('تمدید پشتیبانی سالانه');
    fireEvent.change(screen.getByLabelText('فیلتر مسئول معامله'), { target: { value: 'user-1' } });
    expect(screen.getByText('فروش تجهیزات شبکه')).toBeInTheDocument();
    expect(screen.queryByText('تمدید پشتیبانی سالانه')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('فیلتر مسئول معامله'), { target: { value: '' } });
    expect(screen.getByText('تمدید پشتیبانی سالانه')).toBeInTheDocument();
  });

  it('bulk moves selected deals from the list view', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('Pipeline')) return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] };
      return { list: mockDeals, total: mockDeals.length };
    });
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ id: 'deal-1' });
    renderWithClient(<KanbanPage />);
    fireEvent.click(await screen.findByTestId('view-tab-list'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب معامله فروش تجهیزات شبکه' }));
    fireEvent.change(screen.getByLabelText('مرحله جدید برای گروه'), { target: { value: 'stage-2' } });
    fireEvent.click(screen.getByRole('button', { name: 'تغییر مرحله معاملات انتخاب‌شده' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/Opportunity/deal-1', expect.objectContaining({ pipelineStageId: 'stage-2' })));
  });

  it('exports only the selected deals from the list view', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('Pipeline')) return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] };
      return { list: mockDeals, total: mockDeals.length };
    });
    const blob = vi.spyOn(apiClient, 'getBlob').mockResolvedValue(new Blob(['selected csv']));
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => '/selected.csv'), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderWithClient(<KanbanPage />);
    fireEvent.click(await screen.findByTestId('view-tab-list'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب معامله فروش تجهیزات شبکه' }));
    fireEvent.click(screen.getByRole('button', { name: 'خروجی معاملات انتخاب‌شده' }));
    await waitFor(() => expect(blob).toHaveBeenCalledWith('/BidarExport/Opportunity?ids=deal-1'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('reassigns selected deals from the list view', async () => {
    const deals = mockDeals.map((deal, index) => ({ ...deal, assignedUserId: `user-${index + 1}`, assignedUserName: `مسئول ${index + 1}` }));
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('Pipeline')) return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] };
      return { list: deals, total: deals.length };
    });
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ id: 'deal-1' });
    renderWithClient(<KanbanPage />);
    fireEvent.click(await screen.findByTestId('view-tab-list'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب معامله فروش تجهیزات شبکه' }));
    fireEvent.change(screen.getByLabelText('مسئول جدید برای گروه'), { target: { value: 'user-2' } });
    fireEvent.click(screen.getByRole('button', { name: 'تغییر مسئول معاملات انتخاب‌شده' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/Opportunity/deal-1', { assignedUserId: 'user-2' }));
  });

  it('hides bulk edit and export actions when the assigned role denies them', async () => {
    vi.mocked(usePermissions).mockReturnValue({ canExport: false, canImport: false, canMassUpdate: false, canEditOpportunity: false, canEditActivities: false, canEditCareCards: false, canReadCareCards: false, canReassignOpportunity: false, canReadDealAmount: false, isLoading: false });
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('Pipeline')
      ? { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] }
      : { list: mockDeals, total: mockDeals.length });
    renderWithClient(<KanbanPage />);
    fireEvent.click(await screen.findByTestId('view-tab-list'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب معامله فروش تجهیزات شبکه' }));
    expect(screen.queryByRole('button', { name: 'تغییر مرحله معاملات انتخاب‌شده' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تغییر مسئول معاملات انتخاب‌شده' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'خروجی معاملات انتخاب‌شده' })).not.toBeInTheDocument();
  });

  it('optimistically moves deal from stage-1 to stage-2 and sends PATCH request', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('Pipeline')) {
        return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] };
      }
      return { list: mockDeals, total: 2 };
    });

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({
      id: 'deal-1',
      pipelineStageId: 'stage-2',
      stage: 'Qualification',
    });

    renderWithClient(<KanbanPage />);

    await waitFor(() => {
      expect(screen.getByTestId('deal-card-deal-1')).toBeInTheDocument();
    });

    const dealCard = screen.getByTestId('deal-card-deal-1');
    const targetColumn = screen.getByTestId('kanban-column-stage-2');

    // Simulate drag and drop
    const dataTransfer = {
      data: {} as Record<string, string>,
      setData(k: string, v: string) {
        this.data[k] = v;
      },
      getData(k: string) {
        return this.data[k] || '';
      },
      types: ['text/plain'],
    };

    fireEvent.dragStart(dealCard, { dataTransfer });
    fireEvent.dragOver(targetColumn, { dataTransfer });
    fireEvent.drop(targetColumn, { dataTransfer });

    // Assert optimistic movement: stage-2 now has 2 deals, stage-1 has 0
    await waitFor(() => {
      expect(screen.getByTestId('kanban-column-stage-2')).toHaveTextContent('۲ معامله');
      expect(screen.getByTestId('kanban-column-stage-1')).toHaveTextContent('۰ معامله');
    });

    // Assert PATCH call sends deterministic EspoCRM enum instead of Persian label
    expect(patchSpy).toHaveBeenCalledWith('/Opportunity/deal-1', {
      pipelineStageId: 'stage-2',
      stage: 'Qualification',
    });
  });

  it('rolls back optimistic move when PATCH request fails with server error', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('Pipeline')) {
        return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] };
      }
      return { list: mockDeals, total: 2 };
    });

    vi.spyOn(apiClient, 'patch').mockRejectedValue(
      new ApiError(500, 'Internal Server Error', 'Database write error')
    );

    renderWithClient(<KanbanPage />);

    await waitFor(() => {
      expect(screen.getByTestId('deal-card-deal-1')).toBeInTheDocument();
    });

    const dealCard = screen.getByTestId('deal-card-deal-1');
    const targetColumn = screen.getByTestId('kanban-column-stage-2');

    const dataTransfer = {
      data: {} as Record<string, string>,
      setData(k: string, v: string) {
        this.data[k] = v;
      },
      getData(k: string) {
        return this.data[k] || '';
      },
      types: ['text/plain'],
    };

    fireEvent.dragStart(dealCard, { dataTransfer });
    fireEvent.dragOver(targetColumn, { dataTransfer });
    fireEvent.drop(targetColumn, { dataTransfer });

    // Should rollback after rejection
    await waitFor(() => {
      expect(screen.getByTestId('kanban-column-stage-1')).toHaveTextContent('۱ معامله');
      expect(screen.getByTestId('kanban-column-stage-2')).toHaveTextContent('۱ معامله');
      expect(screen.getByText(/خطا در انتقال معامله/i)).toBeInTheDocument();
    });
  });

  it('resolveEspoStageEnum handles Persian ZWNJ, Arabic glyphs, and negative keywords accurately', () => {
    expect(resolveEspoStageEnum('تایید پیش‌فاکتور')).toBe('Proposal');
    expect(resolveEspoStageEnum('پيش فاكتور')).toBe('Proposal');
    expect(resolveEspoStageEnum('عدم تایید')).toBe('Closed Lost');
    expect(resolveEspoStageEnum('تایید نهایی')).toBe('Closed Won');
  });

  it('same-column drop guard does NOT trigger PATCH', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('Pipeline')) {
        return { list: [{ id: 'pipe-1', name: 'فروش اصلی', stages: mockStages }] };
      }
      return { list: mockDeals, total: 2 };
    });
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({});

    renderWithClient(<KanbanPage />);

    const dealCard = await screen.findByTestId('deal-card-deal-1');
    const sameColumn = screen.getByTestId('kanban-column-stage-1');

    const dataTransfer = {
      data: {} as Record<string, string>,
      setData(k: string, v: string) {
        this.data[k] = v;
      },
      getData(k: string) {
        return this.data[k] || '';
      },
      types: ['application/x-bidar-deal', 'text/plain'],
    };

    fireEvent.dragStart(dealCard, { dataTransfer });
    fireEvent.dragOver(sameColumn, { dataTransfer });
    fireEvent.drop(sameColumn, { dataTransfer });

    expect(patchSpy).not.toHaveBeenCalled();
  });
});
