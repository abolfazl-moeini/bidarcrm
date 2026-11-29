import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { DealItemsPanel } from '../features/deals/components/DealItemsPanel';
import { apiClient } from '../lib/api-client';

function renderWithClient(ui: React.ReactElement, queryClient: QueryClient) {
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

function createClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });
}

describe('DealItemsPanel - server owns Opportunity amount (FIX-02)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const mockItems = {
    list: [
      {
        id: 'item-1',
        name: 'آیتم تستی',
        quantity: 2,
        unitPrice: 5000,
        discountPercent: 0,
        lineTotal: 10000,
      },
    ],
    total: 1,
  };

  function mockGets() {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('/BidarDealItem')) {
        return mockItems;
      }
      if (url.includes('/BidarProduct')) {
        return { list: [], total: 0 };
      }
      return { list: [], total: 0 };
    });
  }

  it('adds an item without PATCHing /Opportunity and invalidates deal detail', async () => {
    mockGets();
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'item-new' });
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({});

    const queryClient = createClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    renderWithClient(<DealItemsPanel dealId="deal-1" dealName="معامله تستی" />, queryClient);

    await waitFor(() => {
      expect(screen.getByText('آیتم تستی')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /افزودن محصول/ }));

    fireEvent.change(screen.getByPlaceholderText(/عنوان کالا یا خدمات/), {
      target: { value: 'آیتم جدید' },
    });

    fireEvent.click(screen.getByRole('button', { name: /ثبت آیتم/ }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/BidarDealItem', expect.objectContaining({
        opportunityId: 'deal-1',
      }));
    });

    expect(patchSpy).not.toHaveBeenCalled();

    await waitFor(() => {
      const calls = invalidateSpy.mock.calls.map((c) => JSON.stringify(c[0]));
      expect(calls.some((k) => k.includes('dealItems'))).toBe(true);
      expect(calls.some((k) => k.includes('deals') && k.includes('deal-1'))).toBe(true);
    });
  });

  it('deletes an item without PATCHing /Opportunity', async () => {
    mockGets();
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({});
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({});

    const queryClient = createClient();
    renderWithClient(<DealItemsPanel dealId="deal-1" dealName="معامله تستی" />, queryClient);

    await waitFor(() => {
      expect(screen.getByText('آیتم تستی')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('حذف آیتم'));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('/BidarDealItem/item-1');
    });

    expect(patchSpy).not.toHaveBeenCalled();
  });
});
