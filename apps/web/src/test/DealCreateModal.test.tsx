import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { DealCreateModal, parseTomanAmount } from '../features/kanban/components/DealCreateModal';
import { apiClient } from '../lib/api-client';
import { EspoListResponse } from '../types/espocrm';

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

describe('DealCreateModal Component', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('parseTomanAmount correctly converts Persian and Western digits with commas', () => {
    expect(parseTomanAmount('')).toBe(0);
    expect(parseTomanAmount('25000000')).toBe(25000000);
    expect(parseTomanAmount('۲۵,۰۰۰,۰۰۰')).toBe(25000000);
    expect(parseTomanAmount('۱۲۰،۵۰۰،۰۰۰')).toBe(120500000);
    expect(parseTomanAmount('۵۰ ۰۰۰ ۰۰۰')).toBe(50000000);
  });

  it('renders modal with Persian labels when open', () => {
    renderWithClient(
      <DealCreateModal
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText('ثبت معامله جدید')).toBeInTheDocument();
    expect(screen.getByText(/نام معامله/i)).toBeInTheDocument();
    expect(screen.getByText(/مبلغ معامله/i)).toBeInTheDocument();
    expect(screen.getByText(/کاریز فروش/i)).toBeInTheDocument();
    expect(screen.getByText(/مرحله کاریز/i)).toBeInTheDocument();
  });

  it('validates required name field before submitting', async () => {
    renderWithClient(
      <DealCreateModal
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    const submitBtn = screen.getByRole('button', { name: /ذخیره معامله/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/نام معامله الزامی است/i)).toBeInTheDocument();
  });

  it('submits POST /Opportunity with parsed Toman amount and triggers callbacks', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      id: 'deal-new-1',
      name: 'فروش لایسنس سازمانی',
      amount: 45000000,
      stage: 'سرنخ جدید',
    });

    const onClose = vi.fn();
    const onSuccess = vi.fn();

    renderWithClient(
      <DealCreateModal
        isOpen={true}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    );

    fireEvent.change(screen.getByTestId('deal-name-input'), {
      target: { value: 'فروش لایسنس سازمانی' },
    });
    fireEvent.change(screen.getByTestId('deal-amount-input'), {
      target: { value: '۴۵,۰۰۰,۰۰۰' },
    });

    const submitBtn = screen.getByRole('button', { name: /ذخیره معامله/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/Opportunity', expect.objectContaining({
        name: 'فروش لایسنس سازمانی',
        amount: 45000000,
        currencyCode: 'IRR',
      }));
    });

    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('saves the selected configurable lead source on the new deal', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (endpoint: string) => {
      if (endpoint.includes('BidarLeadSource')) return { list: [{ id: 'source-7', name: 'نمایشگاه' }] };
      return { list: [] };
    });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'deal-source', name: 'پیگیری نمایشگاه' });
    renderWithClient(<DealCreateModal isOpen onClose={vi.fn()} />);
    fireEvent.change(screen.getByTestId('deal-name-input'), { target: { value: 'پیگیری نمایشگاه' } });
    await screen.findByRole('option', { name: 'نمایشگاه' });
    fireEvent.change(screen.getByLabelText('شیوه آشنایی'), { target: { value: 'source-7' } });
    fireEvent.click(screen.getByRole('button', { name: /ذخیره معامله/i }));
    await waitFor(() => expect(postSpy).toHaveBeenCalledWith('/Opportunity', expect.objectContaining({ bidarLeadSourceId: 'source-7' })));
  });

  it('uses the configured base currency when creating a deal', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (endpoint: string) => endpoint.startsWith('/BidarCurrency')
      ? { list: [{ id: 'usd', name: 'دلار آمریکا', code: 'USD', exchangeRate: 500000, precision: 2, isBase: true, isActive: true }] }
      : { list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'deal-usd', name: 'قرارداد دلاری', currencyCode: 'USD' });
    renderWithClient(<DealCreateModal isOpen onClose={vi.fn()} />);
    fireEvent.change(screen.getByTestId('deal-name-input'), { target: { value: 'قرارداد دلاری' } });
    await waitFor(() => expect(screen.getByLabelText('ارز معامله')).toHaveValue('USD'));
    fireEvent.click(screen.getByRole('button', { name: /ذخیره معامله/i }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/Opportunity', expect.objectContaining({ name: 'قرارداد دلاری', currencyCode: 'USD' })));
  });

  it('never sends placeholder stage IDs when live stages have not loaded (§26)', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({ list: [] }));
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'deal-nostage', name: 'معامله بدون مرحله زنده' });
    renderWithClient(<DealCreateModal isOpen onClose={vi.fn()} />);
    fireEvent.change(screen.getByTestId('deal-name-input'), { target: { value: 'معامله بدون مرحله زنده' } });
    fireEvent.click(screen.getByRole('button', { name: /ذخیره معامله/i }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/Opportunity', expect.anything()));
    const payload = post.mock.calls[0]![1] as Record<string, unknown>;
    expect(payload.pipelineStageId).toBeUndefined();
  });

  it('sends the live-verified stage ID once stages load (§26)', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (endpoint: string) => {
      if (endpoint.includes('PipelineStage')) return { list: [{ id: 'live-stage-9', name: 'مذاکره', pipelineId: 'pipe-1' }] };
      return { list: [] };
    });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'deal-live', name: 'معامله مرحله زنده' });
    renderWithClient(<DealCreateModal isOpen onClose={vi.fn()} />);
    fireEvent.change(screen.getByTestId('deal-name-input'), { target: { value: 'معامله مرحله زنده' } });
    await screen.findByRole('option', { name: 'مذاکره' });
    fireEvent.click(screen.getByRole('button', { name: /ذخیره معامله/i }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/Opportunity', expect.objectContaining({ pipelineStageId: 'live-stage-9' })));
  });

  it('drops stale product cache on open so a recreated same-name product is used (§23)', async () => {
    const staleClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    staleClient.setQueryData(['products', 'list'], { list: [{ id: 'stale-deleted', name: 'بیمه ثالث', currencyCode: 'IRR', unitPrice: 0 }], total: 1 });
    let resolveFresh: ((v: unknown) => void) | null = null;
    const freshPromise = new Promise((resolve) => { resolveFresh = resolve as (v: unknown) => void; });
    vi.spyOn(apiClient, 'get').mockImplementation(async (endpoint: string) => {
      if (endpoint.startsWith('/BidarProduct')) return freshPromise as unknown as EspoListResponse<never>;
      return { list: [] };
    });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'deal-fresh-prod', name: 'قرارداد تازه' });
    render(<QueryClientProvider client={staleClient}><DealCreateModal isOpen onClose={vi.fn()} /></QueryClientProvider>);
    fireEvent.change(screen.getByTestId('deal-name-input'), { target: { value: 'قرارداد تازه' } });
    fireEvent.click(screen.getByRole('tab', { name: /افزودن محصول/ }));
    // Stale cache must NOT be served: no product option is clickable before the fresh list lands.
    await waitFor(() => expect(screen.queryByRole('button', { name: 'انتخاب بیمه ثالث' })).not.toBeInTheDocument());
    resolveFresh!({ list: [{ id: 'fresh-9', name: 'بیمه ثالث', currencyCode: 'IRR', unitPrice: 0 }], total: 1 });
    await screen.findByRole('button', { name: 'انتخاب بیمه ثالث' });
    fireEvent.click(screen.getByRole('button', { name: 'انتخاب بیمه ثالث' }));
    fireEvent.click(screen.getByRole('button', { name: /ذخیره معامله/i }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarDealItem', expect.objectContaining({ productId: 'fresh-9' })));
    expect(post).not.toHaveBeenCalledWith('/BidarDealItem', expect.objectContaining({ productId: 'stale-deleted' }));
  });
});
