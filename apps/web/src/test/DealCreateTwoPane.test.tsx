import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { DealCreateModal } from '../features/kanban/components/DealCreateModal';
import { DealCard } from '../features/kanban/components/DealCard';
import { apiClient } from '../lib/api-client';
import { authStore } from '../features/auth/authStore';
import { Opportunity } from '../types/espocrm';

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

const mockContacts = [
  { id: 'contact-9', name: 'خانم احمدزاده', firstName: 'خانم', lastName: 'احمدزاده', phoneNumber: '09120000009', emailAddress: 'a@example.ir', assignedUserName: 'کارشناس فروش' },
];

describe('DealCreateModal two-pane buyer flow (§23)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authStore, 'getState').mockReturnValue({
      user: { id: 'admin', userName: 'admin', name: 'Admin', isAdmin: true },
      token: 'token', isAuthenticated: true, isLoading: false, error: null,
    } as never);
  });

  function mockBasics(extra?: (url: string) => unknown) {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('/Contact?')) return { list: mockContacts };
      if (url.includes('/User?')) return { list: [] };
      if (url.includes('/BidarCustomField')) return { list: [] };
      if (extra) {
        const override = extra(url);
        if (override !== undefined) return override as never;
      }
      return { list: [] };
    });
  }

  it('renders buyer and product tabs in a two-pane layout', () => {
    mockBasics();
    renderWithClient(<DealCreateModal isOpen onClose={vi.fn()} />);
    expect(screen.getByRole('tab', { name: 'اطلاعات خریدار' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /افزودن محصول/ })).toBeInTheDocument();
  });

  it('locks phone and email with a duplicate notice for an existing buyer', async () => {
    mockBasics();
    renderWithClient(<DealCreateModal isOpen onClose={vi.fn()} />);
    fireEvent.focus(screen.getByTestId('deal-contact-selector'));
    fireEvent.change(screen.getByTestId('deal-contact-selector'), { target: { value: 'احمدزاده' } });
    fireEvent.click(await screen.findByRole('button', { name: /خانم احمدزاده/ }));
    expect(await screen.findByText('این خریدار قبلا در دیدار شما ثبت شده است')).toBeInTheDocument();
    expect(screen.getByLabelText('تلفن قفل‌شده خریدار')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('ایمیل قفل‌شده خریدار')).toHaveAttribute('readonly');
    expect(screen.getByText(/\[مسئول: کارشناس فروش\]/)).toBeInTheDocument();
  });

  it('marks unknown buyer and company names with a new badge and auto-titles the deal', async () => {
    mockBasics();
    renderWithClient(<DealCreateModal isOpen onClose={vi.fn()} />);
    fireEvent.change(screen.getByTestId('deal-contact-selector'), { target: { value: 'محمد احمدی' } });
    const badges = await screen.findAllByText('جدید');
    expect(badges.length).toBeGreaterThan(0);
    expect(badges[0].className).toMatch(/blue/);
    expect(screen.getByTestId('deal-name-input')).toHaveValue('معامله محمد احمدی');
    fireEvent.change(screen.getByTestId('deal-account-selector'), { target: { value: 'سرو' } });
    expect((await screen.findAllByText('جدید')).length).toBeGreaterThanOrEqual(2);
  });

  it('drops stale buyer caches on open so a deleted buyer shows the new badge (§23)', async () => {
    const staleClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    staleClient.setQueryData(['contacts', 'list'], { list: [{ id: 'stale-contact', name: 'محمد احمدی', firstName: 'محمد', lastName: 'احمدی' }], total: 1 });
    staleClient.setQueryData(['accounts', 'list'], { list: [{ id: 'stale-account', name: 'سرو' }], total: 1 });
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async () => ({ list: [] }));
    render(<QueryClientProvider client={staleClient}><DealCreateModal isOpen onClose={vi.fn()} /></QueryClientProvider>);
    fireEvent.change(screen.getByTestId('deal-contact-selector'), { target: { value: 'محمد احمدی' } });
    // Fresh (empty) buyer lists must be fetched; stale deleted rows must not match.
    await waitFor(() => expect(get.mock.calls.some(([url]) => String(url).includes('/Contact'))).toBe(true));
    expect(await screen.findAllByText('جدید')).not.toHaveLength(0);
    expect(screen.queryByText('این خریدار قبلا در دیدار شما ثبت شده است')).not.toBeInTheDocument();
  });

  it('computes product totals from quantity, unit price, and discount', async () => {
    mockBasics((url) => url.includes('/BidarProduct') ? { list: [{ id: 'prod-1', name: 'بیمه ثالث', unitPrice: 10000000 }] } : undefined);
    renderWithClient(<DealCreateModal isOpen onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('tab', { name: /افزودن محصول/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'انتخاب بیمه ثالث' }));
    fireEvent.change(screen.getByLabelText('مبلغ واحد بیمه ثالث'), { target: { value: '10000000' } });
    fireEvent.change(screen.getByLabelText('تخفیف بیمه ثالث'), { target: { value: '10' } });
    expect(await screen.findByText(/جمع اقلام/)).toBeInTheDocument();
    expect(screen.getByTestId('deal-amount-input')).toHaveValue('9000000');
  });

  it('creates contact, account, deal, and deal items on save without duplicating the buyer', async () => {
    mockBasics((url) => url.includes('/BidarProduct') ? { list: [{ id: 'prod-1', name: 'بیمه ثالث', unitPrice: 10000000 }] } : undefined);
    const post = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ id: 'contact-new' })
      .mockResolvedValueOnce({ id: 'account-new' })
      .mockResolvedValueOnce({ id: 'deal-new', name: 'درخواست پکیج آموزشی' })
      .mockResolvedValue({});
    renderWithClient(<DealCreateModal isOpen onClose={vi.fn()} stages={[{ id: 'stage-1', name: 'تماس اولیه' }]} />);
    fireEvent.change(screen.getByTestId('deal-contact-selector'), { target: { value: 'محمد احمدی' } });
    fireEvent.change(screen.getByLabelText('شماره موبایل خریدار'), { target: { value: '09120000001' } });
    fireEvent.change(screen.getByLabelText('ایمیل خریدار'), { target: { value: 'm@example.ir' } });
    fireEvent.click(screen.getByRole('button', { name: 'افزودن ایمیل جدید' }));
    fireEvent.change(screen.getByLabelText('ایمیل اضافی 1'), { target: { value: 'm2@example.ir' } });
    fireEvent.change(screen.getByLabelText('گروه مشتری'), { target: { value: 'VIP' } });
    fireEvent.change(screen.getByTestId('deal-account-selector'), { target: { value: 'سرو' } });
    fireEvent.change(screen.getByTestId('deal-name-input'), { target: { value: 'درخواست پکیج آموزشی' } });
    fireEvent.click(screen.getByRole('tab', { name: /افزودن محصول/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'انتخاب بیمه ثالث' }));
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره معامله' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/Contact', expect.objectContaining({ lastName: 'احمدی' })));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/Account', expect.objectContaining({ name: 'سرو' })));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/Opportunity', expect.objectContaining({ name: 'درخواست پکیج آموزشی', contactId: 'contact-new', accountId: 'account-new' })));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarDealItem', expect.objectContaining({ opportunityId: 'deal-new', quantity: 1, discountPercent: 0 })));
    const contactPosts = post.mock.calls.filter(([url]) => url === '/Contact');
    expect(contactPosts).toHaveLength(1);
  });

  it('shows the product count badge on the kanban card', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('/BidarDealItem')) return { list: [{ id: 'item-1' }], total: 1 };
      return { list: [] };
    });
    const deal = { id: 'deal-1', name: 'درخواست پکیج آموزشی', amount: 9000000, stage: 'Prospecting' } as Opportunity;
    renderWithClient(<DealCard deal={deal} />);
    expect(await screen.findByText('۱ محصول')).toBeInTheDocument();
  });
});
