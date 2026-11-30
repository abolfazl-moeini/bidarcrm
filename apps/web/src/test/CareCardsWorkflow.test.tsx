import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { apiClient } from '../lib/api-client';
import { CareCardsPage } from '../pages/CareCardsPage';
import { DealSidebar } from '../features/deals/components/DealSidebar';
import { Opportunity } from '../types/espocrm';

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

const mockDeal = {
  id: 'deal-1',
  name: 'معامله مراقبت پس از فروش',
  amount: 30000000,
  stage: 'Closed Won',
  pipelineStageId: 'stage-9',
} as Opportunity;

describe('Care cards workflow (§22)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('boards cards by status with a "بسته شده" column and drag targets', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/BidarCareCard')) {
        return {
          list: [
            { id: 'card-1', name: 'نصب و راه‌اندازی مشتری', cardType: 'Kanban', status: 'New', priority: 'Normal' },
            { id: 'card-2', name: 'تماس نظرسنجی', cardType: 'Kanban', status: 'InProgress', priority: 'Normal' },
          ],
        };
      }
      return { list: [] };
    });
    render(<CareCardsPage />);
    expect(await screen.findByTestId('care-column-New')).toBeInTheDocument();
    expect(screen.getByTestId('care-column-InProgress')).toBeInTheDocument();
    expect(screen.getByTestId('care-column-Closed')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /بسته شده/ })).toBeInTheDocument();
    expect(screen.getByText('نصب و راه‌اندازی مشتری')).toBeInTheDocument();
  });

  it('marks high priority cards with a red flag', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) =>
      url.startsWith('/BidarCareCard')
        ? { list: [{ id: 'card-9', name: 'نصب و راه‌اندازی مشتری', cardType: 'Activity', status: 'New', priority: 'High' }] }
        : { list: [] });
    render(<CareCardsPage />);
    expect(await screen.findByLabelText('پرچم اولویت بالا')).toBeInTheDocument();
  });

  it('closes a card via the close button', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) =>
      url.startsWith('/BidarCareCard')
        ? { list: [{ id: 'card-3', name: 'پیگیری نصب', cardType: 'Activity', status: 'InProgress', priority: 'Normal' }] }
        : { list: [] });
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
    render(<CareCardsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'بستن کارت پیگیری نصب' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/BidarCareCard/card-3', { status: 'Closed' }));
  });

  it('saves due date and logs the initial description as a timeline note', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'card-7' });
    render(<CareCardsPage />);
    fireEvent.change(screen.getByLabelText('عنوان کارت'), { target: { value: 'نصب و راه‌اندازی مشتری' } });
    fireEvent.change(screen.getByLabelText('سررسید کارت'), { target: { value: '2026-12-20' } });
    fireEvent.change(screen.getByLabelText('شرح کارت'), { target: { value: 'نصب اولیه انجام شد' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره کارت' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(
      '/BidarCareCard',
      expect.objectContaining({ name: 'نصب و راه‌اندازی مشتری', dateEnd: '2026-12-20' }),
    ));
    await waitFor(() => expect(post).toHaveBeenCalledWith(
      '/Note',
      expect.objectContaining({ parentType: 'BidarCareCard', parentId: 'card-7', post: 'نصب اولیه انجام شد' }),
    ));
  });

  it('lists current cards and creates one from the deal sidebar', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) =>
      url.includes('/BidarCareCard')
        ? { list: [{ id: 'card-5', name: 'کارت مراقبت', cardType: 'Activity', status: 'New', priority: 'Normal' }] }
        : { list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'card-6' });
    renderWithClient(<DealSidebar deal={mockDeal} />);
    expect(await screen.findByText('کارت‌های جاری')).toBeInTheDocument();
    expect(screen.getByText('کارت مراقبت')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'افزودن کارت' }));
    fireEvent.change(screen.getByLabelText('عنوان کارت جدید'), { target: { value: 'کارت نظرسنجی' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره کارت جدید' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(
      '/BidarCareCard',
      expect.objectContaining({ name: 'کارت نظرسنجی', opportunityId: 'deal-1' }),
    ));
  });
});
