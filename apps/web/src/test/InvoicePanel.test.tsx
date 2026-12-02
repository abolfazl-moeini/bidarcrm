import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { InvoicePanel } from '../features/deals/components/InvoicePanel';
import { apiClient } from '../lib/api-client';

describe('InvoicePanel', () => {
  it('sends subtotal, discount, and tax inputs for server calculation', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('BidarDealItem')) return { list: [{ id: 'line-1', name: 'خدمت نصب', quantity: 2, unitPrice: 10_000_000, lineTotal: 20_000_000 }] };
      if (url.includes('printSettings')) return { bordered: false, orientation: 'landscape', numberPrefix: 'INV-', nextNumber: 2 };
      if (url.includes('BidarInvoiceTemplate?')) return { list: [{ id: 'tpl-1', name: 'قالب سبز', documentType: 'Proforma', accentColor: '#14532d', fontFamily: 'Vazirmatn', logoUrl: 'https://crm.example/logo.png', sealUrl: '', columns: ['name', 'quantity', 'total'] }] };
      return { list: [] };
    });
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async (url: string) => url.endsWith('/create')
      ? { id: 'invoice-1', total: 19_800_000, numberLabel: 'INV-2' }
      : { url: 'https://gateway.example/pay/invoice' });
    const print = vi.fn();
    Object.defineProperty(window, 'print', { configurable: true, value: print });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><InvoicePanel dealId="deal-1" dealName="معامله تست" /></QueryClientProvider>);
    fireEvent.change(await screen.findByLabelText('تخفیف کل'), { target: { value: '2000000' } });
    fireEvent.change(screen.getByLabelText('مالیات (درصد)'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'ایجاد پیش‌فاکتور' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarInvoiceDocument/create', expect.objectContaining({ opportunityId: 'deal-1', subtotal: 20_000_000, globalDiscount: 2_000_000, taxPercent: 10 })));
    expect(await screen.findByRole('status')).toHaveTextContent(/۱۹,۸۰۰,۰۰۰/);
    fireEvent.click(await screen.findByRole('button', { name: 'ارسال لینک پرداخت' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarInvoiceDocument/invoice-1/payment-link', {}));
    expect(await screen.findByRole('link', { name: 'رفتن به پرداخت آنلاین' })).toHaveAttribute('href', 'https://gateway.example/pay/invoice');
    fireEvent.click(await screen.findByRole('button', { name: 'چاپ فاکتور' }));
    expect(print).toHaveBeenCalledOnce();
    expect(screen.getByLabelText('نسخه چاپ فاکتور')).toHaveAttribute('data-orientation', 'landscape');
    expect(screen.getByLabelText('نسخه چاپ فاکتور')).toHaveTextContent('INV-2');
    expect(screen.getByLabelText('نسخه چاپ فاکتور')).toHaveTextContent('خدمت نصب');
  });

  it('offers only templates for the document type and remembers the selected print template', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('BidarInvoiceTemplate?')) return { list: [
        { id: 'proforma-a', name: 'پیش‌فاکتور سبز', documentType: 'Proforma', accentColor: '#047857', columns: ['name'] },
        { id: 'proforma-b', name: 'پیش‌فاکتور آبی', documentType: 'Proforma', accentColor: '#123456', columns: ['name'] },
        { id: 'invoice-only', name: 'فاکتور رسمی', documentType: 'Invoice', accentColor: '#dc2626', columns: ['name'] },
      ] };
      return { list: [] };
    });
    vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'proforma-1', total: 900, documentType: 'Proforma' });
    window.localStorage.clear();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { unmount } = render(<QueryClientProvider client={client}><InvoicePanel dealId="deal-template" dealName="معامله»" dealAmount={900} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'ایجاد پیش‌فاکتور' }));
    const selector = await screen.findByLabelText('قالب چاپ فاکتور');
    expect(Array.from((selector as HTMLSelectElement).options).map((option) => option.text)).toEqual(['پیش‌فاکتور سبز', 'پیش‌فاکتور آبی']);
    fireEvent.change(selector, { target: { value: 'proforma-b' } });
    await waitFor(() => expect(window.localStorage.getItem('bidar.invoiceTemplate.deal-template')).toBe('proforma-b'));
    expect(screen.getByLabelText('نسخه چاپ فاکتور')).toHaveTextContent('پیش‌فاکتور آبی');
    unmount();
  });


  it('creates installments tied to the issued invoice', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async (url: string) => url.endsWith('/create')
      ? { id: 'invoice-2', total: 900 }
      : { list: [{ id: 'i-1', amount: 300, dueDate: '2026-12-01' }, { id: 'i-2', amount: 300, dueDate: '2026-12-31' }, { id: 'i-3', amount: 300, dueDate: '2027-01-30' }], total: 900 });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><InvoicePanel dealId="deal-2" dealName="معامله اقساطی" dealAmount={900} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'ایجاد پیش‌فاکتور' }));
    fireEvent.click(await screen.findByRole('button', { name: 'ساخت برنامه اقساط' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarPaymentInstallment/schedule', expect.objectContaining({ invoiceDocumentId: 'invoice-2', installmentCount: 3, intervalDays: 30 })));
    expect(await screen.findByText(/۳ قسط ساخته شد/)).toBeInTheDocument();
  });

  it('lists existing invoices and lets the user schedule payments for a selected invoice', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarInvoiceDocument')
      ? { list: [{ id: 'old-invoice', name: 'پیش‌فاکتور اول', total: 450 }] }
      : { list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ list: [{ id: 'inst-1', amount: 150, dueDate: '2026-12-01' }], total: 450 });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><InvoicePanel dealId="deal-3" dealName="معامله چند فاکتوری" dealAmount={450} /></QueryClientProvider>);

    fireEvent.click(await screen.findByRole('button', { name: 'انتخاب فاکتور' }));
    fireEvent.click(screen.getByRole('button', { name: 'ساخت برنامه اقساط' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarPaymentInstallment/schedule', expect.objectContaining({ invoiceDocumentId: 'old-invoice' })));
    expect(screen.getByText(/پیش‌فاکتور اول/)).toBeInTheDocument();
  });

  it('loads and displays persisted installments for the selected invoice', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('installment-summary')) return { total: 600, paid: 300, remaining: 300 };
      if (url.includes('BidarInvoiceDocument')) return { list: [{ id: 'invoice-with-plan', name: 'فاکتور اقساطی', total: 600 }] };
      if (url.includes('BidarPaymentInstallment')) return { list: [{ id: 'installment-1', name: 'قسط ۱', amount: 300, dueDate: '2026-12-15', status: 'Pending' }] };
      return { list: [] };
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><InvoicePanel dealId="deal-4" dealName="معامله" dealAmount={600} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'انتخاب فاکتور' }));
    expect(await screen.findByText(/قسط ۱/)).toBeInTheDocument();
    expect(screen.getByLabelText('مبلغ قسط ۱')).toHaveValue(300);
    expect(screen.getByLabelText('سررسید قسط ۱')).toHaveValue('2026-12-15');
    expect(await screen.findByText(/پرداخت‌شده: ۳۰۰ تومان · مانده: ۳۰۰ تومان/)).toBeInTheDocument();
  });

  it('saves edited amount and due date for a pending installment', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarInvoiceDocument')
      ? { list: [{ id: 'invoice-edit', name: 'فاکتور', total: 600 }] }
      : { list: [{ id: 'installment-edit', name: 'قسط اول', amount: 300, dueDate: '2026-12-15', status: 'Pending' }] });
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><InvoicePanel dealId="deal-edit" dealName="معامله" dealAmount={600} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'انتخاب فاکتور' }));
    fireEvent.change(await screen.findByLabelText('مبلغ قسط اول'), { target: { value: '350' } });
    fireEvent.change(screen.getByLabelText('سررسید قسط اول'), { target: { value: '2026-12-20' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره قسط' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/BidarPaymentInstallment/installment-edit', { amount: 350, dueDate: '2026-12-20' }));
  });

  it('requests a payment link for a pending installment and displays payment transaction history', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('BidarInvoiceDocument')) return { list: [{ id: 'invoice-pay', name: 'فاکتور', total: 20000 }] };
      if (url.includes('BidarPaymentTransaction')) return { list: [{ id: 'transaction-1', name: 'قسط اول', amount: 20000, status: 'Paid', referenceId: 'ref-123' }] };
      if (url.includes('BidarPaymentInstallment')) return { list: [{ id: 'installment-pay', name: 'قسط اول', amount: 20000, dueDate: '2026-12-15', status: 'Pending' }] };
      if (url.includes('installment-summary')) return { total: 20000, paid: 0, remaining: 20000 };
      return { list: [] };
    });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ url: 'https://www.zarinpal.com/pg/StartPay/A1' });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><InvoicePanel dealId="deal-pay" dealName="معامله" dealAmount={20000} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'انتخاب فاکتور' }));
    fireEvent.click(await screen.findByRole('button', { name: 'لینک پرداخت قسط' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarPaymentInstallment/installment-pay/payment-link', {}));
    expect(await screen.findByRole('link', { name: 'رفتن به پرداخت آنلاین' })).toHaveAttribute('href', 'https://www.zarinpal.com/pg/StartPay/A1');
    expect(await screen.findByText(/کد پیگیری ref-123/)).toBeInTheDocument();
  });

  it('creates a similar proforma from an existing invoice', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarInvoiceDocument')
      ? { list: [{ id: 'proforma-source', name: 'پیش‌فاکتور قبلی', total: 900, documentType: 'Proforma', numberLabel: 'INV-41' }] }
      : { list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'proforma-copy', name: 'پیش‌فاکتور مشابه', total: 900, documentType: 'Proforma' });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><InvoicePanel dealId="deal-clone" dealName="معامله" dealAmount={900} /></QueryClientProvider>);
    expect(await screen.findByText(/INV-41/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'ایجاد مشابه' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarInvoiceDocument/proforma-source/clone', {}));
  });

  it('converts a proforma to a final invoice through the one-way server action', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarInvoiceDocument')
      ? { list: [{ id: 'proforma-convert', name: 'پیش‌فاکتور', total: 900, documentType: 'Proforma' }] }
      : { list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'proforma-convert', name: 'فاکتور', total: 900, documentType: 'Invoice' });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><InvoicePanel dealId="deal-convert" dealName="معامله" dealAmount={900} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'تبدیل به فاکتور' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarInvoiceDocument/proforma-convert/convert', {}));
  });

  it('shows a live warehouse stock indicator for each invoice product line', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('BidarDealItem')) return { list: [{ id: 'line-1', productId: 'product-1', productName: 'کالای موجود', lineTotal: 500 }] };
      if (url === '/BidarProduct/product-1') return { id: 'product-1', sku: 'SKU-1' };
      if (url === '/BidarSepidar/stock/SKU-1') return { sku: 'SKU-1', quantity: 8, minimum: 2, status: 'available' };
      return { list: [] };
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><InvoicePanel dealId="deal-stock" dealName="فاکتور انبار" /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'استعلام موجودی' }));
    expect(await screen.findByLabelText('موجود')).toBeInTheDocument();
    expect(await screen.findByText('۸ عدد')).toBeInTheDocument();
  });
});
