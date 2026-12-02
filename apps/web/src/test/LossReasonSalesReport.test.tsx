import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LossReasonSalesReport } from '../features/dashboard/components/LossReasonSalesReport';

const data = {
  reason: [{ key: 'PriceTooHigh', label: 'قیمت بالا', count: 2, amount: 300 }],
  time: [{ key: '1405-09', label: '۱۴۰۵-۰۹', count: 2, amount: 300 }],
  user: [{ key: 'u1', label: 'سارا', count: 2, amount: 300 }],
  stage: [{ key: 's1', label: 'مذاکره', count: 2, amount: 300 }],
  product: [{ key: 'p1', label: 'محصول الف', count: 2, amount: 300 }],
};

describe('LossReasonSalesReport', () => {
  it('switches among all five axes and shows count and amount values', () => {
    render(<LossReasonSalesReport analysis={data} />);
    expect(screen.getAllByText('قیمت بالا').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('tab', { name: 'بر محور محصول' }));
    expect(screen.getAllByText('محصول الف').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'مبلغ' }));
    expect(screen.getAllByText('۳۰۰').length).toBeGreaterThan(0);
  });

  it('can hide individual chart rows while keeping the numeric table', () => {
    render(<LossReasonSalesReport analysis={data} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'نمایش قیمت بالا' }));
    expect(screen.queryByRole('img', { name: /قیمت بالا/ })).not.toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('filters the selected analytical axis by lead source', () => {
    render(<LossReasonSalesReport analysis={data} analysisBySource={{ معرفی: { ...data, reason: [{ key: 'NoBudget', label: 'نبود بودجه', count: 1, amount: 80 }] } }} />);
    fireEvent.change(screen.getByLabelText('فیلتر شیوه آشنایی در گزارش شکست'), { target: { value: 'معرفی' } });
    expect(screen.getAllByText('نبود بودجه').length).toBeGreaterThan(0);
    expect(screen.queryByText('قیمت بالا')).not.toBeInTheDocument();
  });
});
