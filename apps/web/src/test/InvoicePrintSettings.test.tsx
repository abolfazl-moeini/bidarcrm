import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InvoicePrintSettings } from '../features/settings/InvoicePrintSettings';
import { apiClient } from '../lib/api-client';

vi.mock('../lib/api-client', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));

describe('InvoicePrintSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({ list: [] });
    vi.mocked(apiClient.post).mockResolvedValue({ id: 'template-1', name: 'قالب فروش' });
  });

  it('loads and saves print layout, numbering, and branded invoice template', async () => {
    render(<InvoicePrintSettings />);
    expect(await screen.findByText('تنظیمات مالی و چاپ فاکتور')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('جهت چاپ'), { target: { value: 'landscape' } });
    fireEvent.click(screen.getByLabelText('نمایش حاشیه فاکتور'));
    fireEvent.change(screen.getByLabelText('پیشوند شماره فاکتور'), { target: { value: 'INV-' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره تنظیمات چاپ' }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/BidarInvoiceTemplate/printSettings', expect.objectContaining({ orientation: 'landscape', bordered: false, numberPrefix: 'INV-' })));

    fireEvent.change(screen.getByLabelText('نام قالب'), { target: { value: 'قالب فروش' } });
    fireEvent.change(screen.getByLabelText('نوع سند قالب'), { target: { value: 'Proforma' } });
    fireEvent.change(screen.getByLabelText('رنگ قالب'), { target: { value: '#14532d' } });
    fireEvent.change(screen.getByLabelText('ستون‌های چاپ'), { target: { value: 'name,quantity,unitPrice,total' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره قالب' }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/BidarInvoiceTemplate', expect.objectContaining({ name: 'قالب فروش', documentType: 'Proforma', accentColor: '#14532d', columns: ['name', 'quantity', 'unitPrice', 'total'] })));
  });

  it('does not overwrite a template edit when the initial template request finishes late', async () => {
    let resolveTemplates!: (value: { list: Array<{ id: string; name: string; documentType: 'Proforma'; accentColor: string; fontFamily: string; columns: string[] }> }) => void;
    vi.mocked(apiClient.get).mockImplementation((url: string) => url.includes('BidarInvoiceTemplate?')
      ? new Promise((resolve) => { resolveTemplates = resolve; })
      : Promise.resolve({ list: [] }));
    render(<InvoicePrintSettings />);
    fireEvent.change(screen.getByLabelText('نام قالب'), { target: { value: 'Lydian Proforma' } });
    fireEvent.change(screen.getByLabelText('نوع سند قالب'), { target: { value: 'Proforma' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره قالب' }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/BidarInvoiceTemplate', expect.objectContaining({ name: 'Lydian Proforma' })));
    resolveTemplates({ list: [{ id: 'old', name: 'قالب قبلی', documentType: 'Proforma', accentColor: '#047857', fontFamily: 'Vazirmatn', columns: ['name'] }] });
    expect(screen.getByLabelText('نام قالب')).toHaveValue('Lydian Proforma');
  });
});
