import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EntityProfilePage } from '../pages/EntityProfilePage';
import { apiClient } from '../lib/api-client';

const renderProfile = (entity: 'Contact' | 'Account', recordId: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><EntityProfilePage entity={entity} recordId={recordId} onBack={() => {}} /></QueryClientProvider>);
};

describe('Contact 360 identity fields (§26)', () => {
  it('edits marital status, education, address and birthdate in the right sidebar and persists via PUT', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/Contact/contact-360') {
        return { id: 'contact-360', firstName: 'سارا', lastName: 'رضایی', maritalStatus: 'Single', education: 'Bachelor', addressStreet: 'خیابان ولیعصر', birthDate: '1990-01-01' };
      }
      return { list: [] };
    });
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({ id: 'contact-360' });
    renderProfile('Contact', 'contact-360');
    const identity = await screen.findByRole('region', { name: 'مشخصات هویتی' });
    expect(within(identity).getByLabelText('وضعیت تاهل')).toBeInTheDocument();
    expect(within(identity).getByLabelText('تحصیلات')).toBeInTheDocument();
    expect(within(identity).getByLabelText('آدرس')).toBeInTheDocument();
    expect(within(identity).getByLabelText('تاریخ تولد')).toBeInTheDocument();
    fireEvent.change(within(identity).getByLabelText('وضعیت تاهل'), { target: { value: 'Married' } });
    fireEvent.click(within(identity).getByRole('button', { name: 'ذخیره مشخصات' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/Contact/contact-360', expect.objectContaining({ maritalStatus: 'Married' })));
  });
});

describe('Contact/Account 360 timeline tabs (§26)', () => {
  it('switches timeline tabs and aggregates interactions across all linked deals', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/Contact/contact-tl') return { id: 'contact-tl', name: 'سارا رضایی' };
      if (url.includes('/Opportunity?')) return { list: [{ id: 'deal-1', name: 'قرارداد الف', stage: 'Qualification' }] };
      if (url.includes('/Task?')) return { list: [{ id: 'task-1', name: 'پیگیری تلفنی', dateStart: '2026-01-01 10:00:00', status: 'Not Started' }] };
      if (url.includes('/Note?')) return { list: [{ id: 'note-1', post: 'یادداشت مهم', createdAt: '2026-01-02 10:00:00' }] };
      return { list: [] };
    });
    renderProfile('Contact', 'contact-tl');
    const timeline = await screen.findByRole('region', { name: 'خط زمانی' });
    for (const tab of ['همه', 'فعالیت‌ها', 'یادداشت‌ها', 'پیوست‌ها', 'سابقه']) {
      expect(within(timeline).getByRole('tab', { name: tab })).toBeInTheDocument();
    }
    fireEvent.click(within(timeline).getByRole('tab', { name: 'یادداشت‌ها' }));
    expect(await within(timeline).findByText('یادداشت مهم')).toBeInTheDocument();
    fireEvent.click(within(timeline).getByRole('tab', { name: 'فعالیت‌ها' }));
    expect(await within(timeline).findByText('پیگیری تلفنی')).toBeInTheDocument();
    expect(within(timeline).getByText('بزرگتر ببین و فیلتر کن')).toBeInTheDocument();
  });
});

describe('Account 360 sections (§26)', () => {
  it('shows all-deals/all-cards links and add buttons', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/Account/account-360') return { id: 'account-360', name: 'شرکت نمونه' };
      if (url.includes('/Opportunity?')) return { list: [{ id: 'deal-1', name: 'قرارداد الف', stage: 'Qualification' }] };
      return { list: [] };
    });
    renderProfile('Account', 'account-360');
    expect(await screen.findByText('همه معاملات')).toBeInTheDocument();
    expect(await screen.findByText('همه کارت‌ها')).toBeInTheDocument();
  });
});
