import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EntityProfilePage } from '../pages/EntityProfilePage';
import { apiClient } from '../lib/api-client';

describe('EntityProfilePage', () => {
  it('shows an account profile with linked contacts and open deals', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/Account/account-1') return { id: 'account-1', name: 'شرکت نمونه' };
      if (url.includes('/Contact?')) return { list: [{ id: 'contact-1', name: 'سارا رضایی' }] };
      if (url.includes('/Opportunity?')) return { list: [{ id: 'deal-1', name: 'قرارداد پشتیبانی', stage: 'Qualification' }] };
      return { list: [] };
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><EntityProfilePage entity="Account" recordId="account-1" onBack={() => {}} /></QueryClientProvider>);
    expect(await screen.findByRole('heading', { name: 'شرکت نمونه' })).toBeInTheDocument();
    expect(await screen.findByText('سارا رضایی')).toBeInTheDocument();
    expect(await screen.findByText('قرارداد پشتیبانی')).toBeInTheDocument();
    expect(screen.getByText('کارمندان')).toBeInTheDocument();
    expect(screen.getByText('کارت‌های جاری')).toBeInTheDocument();
    expect(screen.getByText('معاملات جاری')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ معامله جدید' })).toBeInTheDocument();
  });

  it('prefills the person when creating a deal from a contact profile', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/Contact/contact-1') return { id: 'contact-1', name: 'سارا رضایی' };
      if (url.startsWith('/Contact?')) return { list: [{ id: 'contact-1', name: 'سارا رضایی' }] };
      return { list: [] };
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><EntityProfilePage entity="Contact" recordId="contact-1" onBack={() => {}} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: '+ معامله جدید' }));
    await waitFor(() => expect(screen.getByPlaceholderText('جستجوی شخص مخاطب...')).toHaveValue('سارا رضایی'));
  });

  it('opens an activity form linked to the profile record', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url === '/Account/account-2'
      ? { id: 'account-2', name: 'شرکت دوم' }
      : { list: [] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><EntityProfilePage entity="Account" recordId="account-2" onBack={() => {}} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'افزودن فعالیت جدید' }));
    expect(await screen.findByRole('dialog', { name: 'ثبت فعالیت جدید' })).toBeInTheDocument();
  });

  it('links an existing contact to an account from the employee panel', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/Account/account-3') return { id: 'account-3', name: 'شرکت سوم' };
      if (url.startsWith('/Contact?') && url.includes('attribute]=accountId')) return { list: [] };
      if (url.startsWith('/Contact?')) return { list: [{ id: 'contact-3', name: 'مهتاب احمدی' }] };
      return { list: [] };
    });
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><EntityProfilePage entity="Account" recordId="account-3" onBack={() => {}} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: '+ افزودن کارمند' }));
    fireEvent.change(await screen.findByLabelText('انتخاب شخص'), { target: { value: 'contact-3' } });
    fireEvent.click(screen.getByRole('button', { name: 'افزودن به شرکت' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/Contact/contact-3', { accountId: 'account-3' }));
  });

  it('creates and displays a personalized reservation link from a contact profile', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url === '/Contact/contact-4'
      ? { id: 'contact-4', firstName: 'سارا', lastName: 'رضایی' }
      : { list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ url: `/app/reserve/${'a'.repeat(64)}?contact=${'b'.repeat(64)}` });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><EntityProfilePage entity="Contact" recordId="contact-4" onBack={() => {}} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'لینک رزرو اختصاصی' }));
    expect(await screen.findByRole('link', { name: /contact=/ })).toHaveAttribute('href', `/app/reserve/${'a'.repeat(64)}?contact=${'b'.repeat(64)}`);
    expect(post).toHaveBeenCalledWith('/Contact/contact-4/reservationLink', {});
  });
});

describe('EntityProfilePage SMS action (§37)', () => {
  it('opens the SMS modal from a contact profile with a phone number', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/Contact/contact-sms') return { id: 'contact-sms', name: 'سارا رضایی', phoneNumber: '09120000009' };
      return { list: [] };
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><EntityProfilePage entity="Contact" recordId="contact-sms" onBack={() => {}} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'ارسال پیامک' }));
    expect(await screen.findByRole('dialog', { name: 'ارسال پیامک مستقیم' })).toBeInTheDocument();
  });
});
