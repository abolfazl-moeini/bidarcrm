import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { CustomFieldSettings } from '../features/settings/CustomFieldSettings';
import { DealSidebar } from '../features/deals/components/DealSidebar';
import { Opportunity } from '../types/espocrm';

describe('Custom fields sub-tabs and DealSidebar quick actions (§10)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows five entity sub-tabs and filters the field list by entity', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      list: [
        { id: 'f-1', label: 'منبع معرفی', fieldKey: 'referralSource', entityType: 'Contact' },
        { id: 'f-2', label: 'نوع پرداخت مشتری', fieldKey: 'customPayType', entityType: 'Opportunity' },
      ],
    });
    render(<CustomFieldSettings />);
    for (const tab of ['اشخاص', 'شرکت‌ها', 'معاملات', 'کارت‌ها', 'محصولات']) {
      expect(screen.getByRole('tab', { name: tab })).toBeInTheDocument();
    }
    expect(await screen.findByText('منبع معرفی')).toBeInTheDocument();
    expect(screen.queryByText('نوع پرداخت مشتری')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'معاملات' }));
    expect(await screen.findByText('نوع پرداخت مشتری')).toBeInTheDocument();
    expect(screen.queryByText('منبع معرفی')).not.toBeInTheDocument();
  });

  it('focuses the title field when creating a new field', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    render(<CustomFieldSettings />);
    fireEvent.click(screen.getByRole('button', { name: 'ایجاد فیلد جدید' }));
    expect(screen.getByLabelText('عنوان فیلد')).toHaveFocus();
  });

  it('renders the custom-field editor inside the deal sidebar and saves values', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('/BidarCustomFieldValue/')) return { list: [] };
      if (url.includes('/BidarCustomField')) {
        return { list: [{ id: 'f-9', label: 'نوع پرداخت مشتری', fieldKey: 'customPayType', fieldType: 'enum', options: ['نقدی', 'کارت به کارت'] }] };
      }
      return { list: [] };
    });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({});
    const deal = { id: 'deal-9', name: 'معامله فیلد سفارشی', stage: 'Prospecting' } as Opportunity;
    render(<DealSidebar deal={deal} />);
    fireEvent.change(await screen.findByLabelText('نوع پرداخت مشتری'), { target: { value: 'کارت به کارت' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره فیلدهای سفارشی' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(
      '/BidarCustomFieldValue/Opportunity/deal-9/save',
      expect.objectContaining({ values: { customPayType: 'کارت به کارت' } }),
    ));
  });

  it('offers WhatsApp chat and copy-email quick actions for the contact', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(window.navigator, { clipboard: { writeText } });
    const deal = { id: 'deal-10', name: 'معامله', stage: 'Prospecting', contactPhone: '09121234567', contactEmail: 'a@example.ir' } as unknown as Opportunity;
    render(<DealSidebar deal={deal} />);
    const whatsapp = await screen.findByRole('link', { name: 'گفتگو در واتساپ' });
    expect(whatsapp.getAttribute('href')).toContain('wa.me/');
    fireEvent.click(screen.getByRole('button', { name: 'کپی ایمیل' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('a@example.ir'));
    expect(await screen.findByText('کپی شد')).toBeInTheDocument();
  });
});
