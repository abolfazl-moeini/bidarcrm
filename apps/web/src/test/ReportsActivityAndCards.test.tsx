import { describe, expect, it } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { ActivityWorkingHoursReport } from '../features/dashboard/components/ActivityWorkingHoursReport';
import { buildCareCardMetrics } from '../features/dashboard/components/CareCardsAnalyticsReport';
import { DealAnalyticsReports } from '../features/dashboard/components/DealAnalyticsReports';

describe('section 18 activity and care card analytics', () => {
  it('renders a complete 09:00 to 23:00 activity heatmap', () => {
    const { container } = render(<ActivityWorkingHoursReport byHour={{ 9: 2, 23: 1 }} />);
    expect(container.querySelectorAll('[data-hour-bucket]')).toHaveLength(15);
    expect(container.querySelector('[data-hour-bucket="9"]')).toHaveAttribute('data-count', '2');
    expect(container.querySelector('[data-hour-bucket="23"]')).toHaveAttribute('data-count', '1');
  });

  it('filters cards and reports entry count, priority and average closure time', () => {
    const metrics = buildCareCardMetrics([
      { id: 'a', status: 'Closed', priority: 'High', assignedUserId: 'u1', assignedUserName: 'سارا', teamsIds: ['t1'], createdAt: '2026-01-01', modifiedAt: '2026-01-05' },
      { id: 'b', status: 'InProgress', priority: 'Urgent', assignedUserId: 'u2', assignedUserName: 'علی', teamsIds: ['t2'], dateEnd: '2026-01-03', createdAt: '2026-01-02', modifiedAt: '2026-01-03' },
      { id: 'c', status: 'Closed', priority: 'Normal', assignedUserId: 'u1', assignedUserName: 'سارا', teamsIds: ['t1'], createdAt: '2026-01-03', modifiedAt: '2026-01-09' },
    ], { assignedUserId: 'u1', teamId: 't1' });
    expect(metrics.total).toBe(2);
    expect(metrics.byStatus).toEqual({ Closed: 2 });
    expect(metrics.byPriority).toEqual({ High: 1, Normal: 1 });
    expect(metrics.byAssignee).toEqual({ سارا: 2 });
    expect(metrics.overdueOpenCount).toBe(0);
    expect(metrics.averageClosedDays).toBe(5);
    expect(buildCareCardMetrics([
      { id: 'late', status: 'InProgress', priority: 'Urgent', dateEnd: '2020-01-01' },
    ]).overdueOpenCount).toBe(1);
  });

  it('renders deal trends, won/lost conversion speed, and product sales', () => {
    render(<DealAnalyticsReports trend={[{ period: '۱۴۰۵-۰۱', createdCount: 3, wonCount: 1, lostCount: 1, openCount: 1, wonAmount: 10, lostAmount: 5, openAmount: 7 }]} velocity={{ wonAverageDays: 4, lostAverageDays: 6, wonCount: 1, lostCount: 1 }} salesByProduct={[{ key: 'p1', label: 'محصول یک', count: 1, amount: 10 }]} />);
    expect(screen.getByRole('heading', { name: 'روند معاملات بر اساس ماه' })).toBeInTheDocument();
    expect(screen.getByText(/موفق: ۴ روز/)).toBeInTheDocument();
    expect(screen.getByText(/ناموفق: ۶ روز/)).toBeInTheDocument();
    expect(screen.getByText('محصول یک · ۱')).toBeInTheDocument();
  });

  it('opens monthly deal trend details on demand', () => {
    render(<DealAnalyticsReports trend={[{ period: '۱۴۰۵-۰۱', createdCount: 3, wonCount: 1, lostCount: 1, openCount: 1, wonAmount: 10, lostAmount: 5, openAmount: 7 }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'جزئیات ۱۴۰۵-۰۱' }));
    expect(screen.getByText(/مبلغ موفق: ۱۰/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'بستن ۱۴۰۵-۰۱' })).toHaveAttribute('aria-expanded', 'true');
  });
});

import { render } from '@testing-library/react';
import { screen } from '@testing-library/react';
