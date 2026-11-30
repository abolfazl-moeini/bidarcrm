import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import App, { normalizePath } from '../App';
import { authStore } from '../features/auth/authStore';
import { apiClient } from '../lib/api-client';
import { queryClient } from '../lib/query-client';

describe('App Routing & History Synchronization', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('normalizePath correctly handles /app prefix, query strings, and trailing slashes', () => {
    expect(normalizePath('/app/dashboard')).toBe('/dashboard');
    expect(normalizePath('/app/kanban')).toBe('/kanban');
    expect(normalizePath('/app/deals/101')).toBe('/deals/101');
    expect(normalizePath('/app/')).toBe('/');
    expect(normalizePath('/app')).toBe('/');
    expect(normalizePath('/deals/101?source=search#section')).toBe('/deals/101');
    expect(normalizePath('/contacts/')).toBe('/contacts');
    expect(normalizePath('/accounts')).toBe('/accounts');
    expect(normalizePath('/activities')).toBe('/activities');
  });

  it('renders AccountsPage when navigating to /accounts', async () => {
    vi.spyOn(authStore, 'getState').mockReturnValue({
      user: { id: '1', userName: 'admin', name: 'مدیر کل', isAdmin: true },
      token: 'valid-token',
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      list: [
        { id: 'acc-1', name: 'شرکت فناوران هوشمند', industry: 'فناوری اطلاعات', createdAt: '2026-11-20T00:00:00.000Z' },
      ],
      total: 1,
    });

    window.history.pushState(null, '', '/accounts');

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('شرکت‌ها و سازمان‌ها')).toBeInTheDocument();
      expect(screen.getByText('شرکت فناوران هوشمند')).toBeInTheDocument();
    });
  });

  it('renders contacts and companies together in the unified directory mode', async () => {
    queryClient.clear();
    vi.spyOn(authStore, 'getState').mockReturnValue({ user: { id: '1', userName: 'admin', name: 'مدیر کل', isAdmin: true }, token: 'valid-token', isAuthenticated: true, isLoading: false, error: null });
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarCustomerGroup')
      ? { list: [] }
      : url.startsWith('/Contact?')
      ? { list: [{ id: 'contact-unified', name: 'شخص یکپارچه', phoneNumber: '09120000000' }], total: 1 }
      : { list: [{ id: 'account-unified', name: 'شرکت یکپارچه', phoneNumber: '02100000000' }], total: 1 });
    window.history.pushState(null, '', '/directory');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'اشخاص و شرکت‌ها' })).toBeInTheDocument();
    expect(await screen.findByText('شخص یکپارچه')).toBeInTheDocument();
    expect(await screen.findByText('شرکت یکپارچه')).toBeInTheDocument();
    const viewSwitcher = screen.getByRole('navigation', { name: 'نوع فهرست' });
    expect(within(viewSwitcher).getByRole('link', { name: 'اشخاص' })).toHaveAttribute('href', '/contacts');
    expect(within(viewSwitcher).getByRole('link', { name: 'شرکت‌ها' })).toHaveAttribute('href', '/accounts');
  });

  it('serves a tokenized public survey before authentication', async () => {
    vi.spyOn(authStore, 'getState').mockReturnValue({ user: null, token: null, isAuthenticated: false, isLoading: false, error: null });
    vi.spyOn(apiClient, 'get').mockResolvedValue({ name: 'رضایت مشتری', questions: [{ id: 'q1', prompt: 'امتیاز؟', required: true, options: [{ id: 'yes', label: 'بله' }] }] });
    window.history.pushState(null, '', `/survey/${'a'.repeat(64)}`);
    render(<App />);
    expect(await screen.findByText('رضایت مشتری')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ثبت پاسخ' })).toBeInTheDocument();
  });

  it('serves a tokenized public webform before authentication', async () => {
    vi.spyOn(authStore, 'getState').mockReturnValue({ user: null, token: null, isAuthenticated: false, isLoading: false, error: null });
    vi.spyOn(apiClient, 'get').mockResolvedValue({ name: 'فرم عمومی', fields: [{ key: 'name', label: 'نام' }], requiredFields: ['name'] });
    window.history.pushState(null, '', `/webform/${'f'.repeat(64)}`);
    render(<App />);
    expect(await screen.findByText('فرم عمومی')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ثبت درخواست' })).toBeInTheDocument();
  });

  it('opens DealCreateModal when clicking "معامله جدید" in the top bar', async () => {
    vi.spyOn(authStore, 'getState').mockReturnValue({
      user: { id: '1', userName: 'admin', name: 'مدیر کل', isAdmin: true },
      token: 'valid-token',
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      list: [],
      total: 0,
    });

    window.history.pushState(null, '', '/dashboard');

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /افزودن سریع/i }));
    const newDealBtn = screen.getByRole('menuitem', { name: /افزودن معامله/i });
    expect(newDealBtn).toBeInTheDocument();
    fireEvent.click(newDealBtn);

    await waitFor(() => {
      expect(screen.getByText('ثبت معامله جدید')).toBeInTheDocument();
      expect(screen.getByTestId('deal-name-input')).toBeInTheDocument();
    });
  });
});
