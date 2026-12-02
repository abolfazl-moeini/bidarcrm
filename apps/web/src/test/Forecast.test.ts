import { describe, expect, it } from 'vitest';
import { forecastAmounts } from '../features/kanban/forecast';

describe('sales forecast amounts', () => {
  it('weights open deals by stage probability and sums won deals separately', () => {
    const result = forecastAmounts([
      { id: 'a', amount: 1000, stage: 'Proposal' } as never,
      { id: 'b', amount: 500, stage: 'Won' } as never,
      { id: 'c', amount: 200, stage: 'Lost' } as never,
    ], [
      { name: 'Proposal', probability: 40, mappedStatus: 'In Progress' } as never,
      { name: 'Won', mappedStatus: 'Closed Won' } as never,
      { name: 'Lost', mappedStatus: 'Closed Lost' } as never,
    ]);
    expect(result).toEqual({ expected: 400, closed: 500 });
  });
});
