import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { isDueTodayOrOverdue, NextActivityIndicator } from '../features/kanban/components/NextActivityIndicator';

describe('NextActivityIndicator', () => {
  it('warns when there is no scheduled activity', () => {
    render(<NextActivityIndicator today="2026-11-30" />);
    expect(screen.getByText('بدون فعالیت')).toBeInTheDocument();
  });

  it('lets a user schedule the next activity directly from the indicator', () => {
    const onSchedule = vi.fn();
    render(<NextActivityIndicator today="2026-11-30" onSchedule={onSchedule} />);
    fireEvent.click(screen.getByRole('button', { name: 'برنامه‌ریزی فعالیت بعدی: بدون فعالیت' }));
    expect(onSchedule).toHaveBeenCalledOnce();
  });

  it('shows the remaining days for a future activity', () => {
    render(<NextActivityIndicator activityAt="2026-12-07T10:00:00+03:30" today="2026-11-30" />);
    expect(screen.getByText('۷ روز مانده')).toBeInTheDocument();
  });

  it('marks activities due today and overdue', () => {
    const { rerender } = render(<NextActivityIndicator activityAt="2026-11-30T10:00:00+03:30" today="2026-11-30" />);
    expect(screen.getByText('امروز')).toHaveClass('text-emerald-800');
    rerender(<NextActivityIndicator activityAt="2026-11-29T10:00:00+03:30" today="2026-11-30" />);
    expect(screen.getByText('۱ روز گذشته')).toBeInTheDocument();
  });

  it('filters only scheduled activities due by the selected local day', () => {
    expect(isDueTodayOrOverdue(undefined, '2026-11-30')).toBe(false);
    expect(isDueTodayOrOverdue('2026-12-01T10:00:00+03:30', '2026-11-30')).toBe(false);
    expect(isDueTodayOrOverdue('2026-11-29T10:00:00+03:30', '2026-11-30')).toBe(true);
  });
});
