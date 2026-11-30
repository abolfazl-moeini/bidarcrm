import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { getStaleState } from '../features/kanban/hooks/useKanbanDeals';
import { RottenBadge } from '../features/kanban/components/RottenBadge';

describe('Stale pipeline indicators (§1)', () => {
  const day = '2026-11-30T12:00:00Z';
  const daysAgo = (n: number) => new Date(new Date(day).getTime() - n * 86400000).toISOString().replace('T', ' ').slice(0, 19);

  it('marks fresh deals below every threshold', () => {
    expect(getStaleState(daysAgo(1), 3, 7, 30, 'Prospecting', new Date(day))).toBe('fresh');
  });

  it('marks rotten deals past the stage rotten threshold only', () => {
    expect(getStaleState(daysAgo(5), 3, 7, 30, 'Prospecting', new Date(day))).toBe('rotten');
  });

  it('marks stage-stale deals past the stage stale threshold', () => {
    expect(getStaleState(daysAgo(9), 3, 7, 30, 'Prospecting', new Date(day))).toBe('stale');
  });

  it('marks globally-stale deals past the pipeline threshold', () => {
    expect(getStaleState(daysAgo(40), 3, 7, 30, 'Prospecting', new Date(day))).toBe('globalStale');
  });

  it('never marks closed deals stale', () => {
    expect(getStaleState(daysAgo(100), 3, 7, 30, 'Closed Won', new Date(day))).toBe('fresh');
    expect(getStaleState(daysAgo(100), 3, 7, 30, 'Closed Lost', new Date(day))).toBe('fresh');
  });

  it('stays fresh when no thresholds are configured', () => {
    expect(getStaleState(daysAgo(100), null, null, null, 'Prospecting', new Date(day))).toBe('fresh');
  });

  it('renders a gray indicator for rotten deals', () => {
    const { container } = render(<RottenBadge isRotten daysSinceLastActivity={12} staleState="rotten" />);
    const badge = container.querySelector('.bidar-rotten-badge');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveTextContent(/۱۲ روز بدون پیگیری/);
    expect(badge?.className).not.toMatch(/rose/);
  });

  it('renders a red فاسد badge for stage-stale deals', () => {
    render(<RottenBadge isRotten daysSinceLastActivity={9} staleState="stale" />);
    expect(screen.getByText('فاسد')).toBeInTheDocument();
  });

  it('renders a red فاسد کلی badge for globally-stale deals', () => {
    render(<RottenBadge isRotten daysSinceLastActivity={40} staleState="globalStale" />);
    expect(screen.getByText('فاسد کلی')).toBeInTheDocument();
  });
});
