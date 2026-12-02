import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LeadConfiguration } from '../features/settings/LeadConfiguration';
import { apiClient } from '../lib/api-client';

describe('LeadConfiguration', () => {
  it('loads sources and creates a source with advertising cost', async () => {
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarLeadSource') ? { list: [] } : { list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'source-1', name: 'نمایشگاه' });
    render(<LeadConfiguration />);
    await waitFor(() => expect(get).toHaveBeenCalledWith('/BidarLeadSource?maxSize=100'));
    fireEvent.change(screen.getByLabelText('نام شیوه آشنایی'), { target: { value: 'نمایشگاه' } });
    fireEvent.change(screen.getByLabelText('هزینه تبلیغات'), { target: { value: '250000' } });
    fireEvent.click(screen.getByRole('button', { name: 'افزودن شیوه آشنایی' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarLeadSource', expect.objectContaining({ name: 'نمایشگاه', adCost: 250000, isActive: true })));
  });

  it('shows an inline error when configuration cannot be loaded', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('دریافت تنظیمات ناموفق بود'));
    render(<LeadConfiguration />);
    expect(await screen.findByText('دریافت تنظیمات ناموفق بود')).toBeInTheDocument();
  });

  it('can deactivate an existing lead source', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'source-1', name: 'نمایشگاه', isActive: true }] });
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
    render(<LeadConfiguration />);
    fireEvent.click(await screen.findByRole('button', { name: 'غیرفعال کردن نمایشگاه' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/BidarLeadSource/source-1', { isActive: false }));
  });

  it('stores a custom color on a customer group', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'group-1' });
    render(<LeadConfiguration />);
    fireEvent.click(await screen.findByRole('tab', { name: 'گروه‌های مشتری' }));
    fireEvent.change(screen.getByLabelText('نام گروه'), { target: { value: 'نمایندگان' } });
    fireEvent.change(screen.getByLabelText('رنگ گروه'), { target: { value: '#123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'افزودن گروه' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarCustomerGroup', expect.objectContaining({ name: 'نمایندگان', color: '#123456' })));
  });

  it('updates advertising cost on an existing source', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'source-1', name: 'کلیک', adCost: 100, isActive: true }] });
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
    render(<LeadConfiguration />);
    fireEvent.click(await screen.findByRole('button', { name: 'ویرایش هزینه تبلیغات کلیک' }));
    fireEvent.change(screen.getByLabelText('هزینه جدید تبلیغات'), { target: { value: '25000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره هزینه تبلیغات' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/BidarLeadSource/source-1', { adCost: 25000000 }));
  });
});
