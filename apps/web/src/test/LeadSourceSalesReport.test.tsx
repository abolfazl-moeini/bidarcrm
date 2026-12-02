import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LeadSourceSalesReport } from '../features/dashboard/components/LeadSourceSalesReport';

describe('LeadSourceSalesReport', () => {
  it('switches between deal counts and amounts for open, lost, and won sources', () => {
    render(<LeadSourceSalesReport sources={[{ source: 'وب‌سایت', label: 'وب‌سایت', count: 6, amount: 90, openCount: 2, openAmount: 20, lostCount: 1, lostAmount: 10, wonCount: 3, wonAmount: 60 }]} />);
    expect(screen.getByText('۲ جاری')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'مبلغ' }));
    expect(screen.getAllByText(/۲۰/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/۱۰/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/۶۰/).length).toBeGreaterThan(0);
  });

  it('prints the report from its print action', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<LeadSourceSalesReport sources={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'چاپ گزارش' }));
    expect(print).toHaveBeenCalledOnce();
  });

  it('groups status amounts by month and respects the source filter on the time axis', () => {
    render(<LeadSourceSalesReport sources={[{ source: 'وب‌سایت', label: 'وب‌سایت', count: 2, amount: 30 }, { source: 'معرفی', label: 'معرفی', count: 1, amount: 5 }]} timeBreakdown={[
      { period: '1405-08', source: 'وب‌سایت', label: 'وب‌سایت', openCount: 1, openAmount: 10, lostCount: 0, lostAmount: 0, wonCount: 1, wonAmount: 20 },
      { period: '1405-08', source: 'معرفی', label: 'معرفی', openCount: 0, openAmount: 0, lostCount: 1, lostAmount: 5, wonCount: 0, wonAmount: 0 },
    ]} />);
    fireEvent.click(screen.getByRole('button', { name: 'بر محور زمان' }));
    expect(screen.getByText('۱۴۰۵-۰۸')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('فیلتر شیوه آشنایی'), { target: { value: 'وب‌سایت' } });
    expect(screen.getByRole('img', { name: /جاری ۱، ناموفق ۰، موفق ۱/ })).toBeInTheDocument();
  });
});
