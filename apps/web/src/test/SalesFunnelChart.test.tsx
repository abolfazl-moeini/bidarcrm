import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SalesFunnelChart } from '../features/dashboard/components/SalesFunnelChart';

describe('SalesFunnelChart', () => {
  it('shows the drop-off between consecutive pipeline stages', () => {
    render(<SalesFunnelChart stages={[
      { stageId: 'new', stageName: 'جدید', count: 10, amount: 1000 },
      { stageId: 'qualified', stageName: 'ارزیابی', count: 8, amount: 800 },
      { stageId: 'proposal', stageName: 'پیشنهاد', count: 4, amount: 400 },
    ]} />);
    expect(screen.getByText('ریزش نسبت به مرحله قبل: ۲۰٪')).toBeInTheDocument();
    expect(screen.getByText('ریزش نسبت به مرحله قبل: ۵۰٪')).toBeInTheDocument();
  });
});
