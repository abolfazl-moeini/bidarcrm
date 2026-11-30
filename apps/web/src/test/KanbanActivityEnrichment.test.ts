import { describe, expect, it } from 'vitest';
import { getNextActivityDate, isOpportunityRotten } from '../features/kanban/hooks/useKanbanDeals';

describe('Kanban next activity enrichment', () => {
  it('includes planned calls and meetings as well as tasks and chooses the earliest activity', () => {
    const activities = [
      { id: 'task', parentId: 'deal-1', parentType: 'Opportunity', dateStart: '2026-12-09 10:00:00', status: 'Not Started' },
      { id: 'call', parentId: 'deal-1', parentType: 'Opportunity', dateStart: '2026-12-07 10:00:00', status: 'Planned' },
      { id: 'meeting', parentId: 'deal-1', parentType: 'Opportunity', dateStart: '2026-12-08 10:00:00', status: 'Planned' },
      { id: 'other', parentId: 'deal-2', parentType: 'Opportunity', dateStart: '2026-12-06 10:00:00', status: 'Planned' },
    ];
    expect(getNextActivityDate('deal-1', activities)).toBe('2026-12-07 10:00:00');
  });

  it('marks a non-closed deal rotten after its stage inactivity threshold', () => {
    expect(isOpportunityRotten('2026-11-25 12:00:00', 3, 'Prospecting', new Date('2026-11-30T12:00:00Z'))).toBe(true);
    expect(isOpportunityRotten('2026-11-29 12:00:00', 3, 'Prospecting', new Date('2026-11-30T12:00:00Z'))).toBe(false);
    expect(isOpportunityRotten('2026-11-01 12:00:00', 3, 'Closed Won', new Date('2026-11-30T12:00:00Z'))).toBe(false);
  });
});
