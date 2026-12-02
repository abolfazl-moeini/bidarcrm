import { describe, expect, it } from 'vitest';
import { matchesSavedWhere } from '../features/saved-filters/matchesSavedWhere';

describe('matchesSavedWhere', () => {
  it('combines conditions using the requested AND/OR logic', () => {
    const row = { name: 'Acme Iran', amount: 120 };
    expect(matchesSavedWhere(row, { type: 'and', value: [{ type: 'contains', attribute: 'name', value: 'acme' }, { type: 'greaterThan', attribute: 'amount', value: 100 }] })).toBe(true);
    expect(matchesSavedWhere(row, { type: 'or', value: [{ type: 'equals', attribute: 'name', value: 'Other' }, { type: 'lessThan', attribute: 'amount', value: 100 }] })).toBe(false);
  });

  it('supports null and dynamic date range predicates', () => {
    expect(matchesSavedWhere({ emailAddress: '' }, { type: 'isNull', attribute: 'emailAddress' })).toBe(true);
    expect(matchesSavedWhere({ createdAt: '2026-01-09T12:00:00Z' }, { type: 'greaterThanOrEquals', attribute: 'createdAt', value: '2026-01-01' })).toBe(true);
  });

  it('supports not-equals and set-presence operators for opportunity fields', () => {
    const record = { probability: 60, bidarLeadSourceId: 'source-1', tags: '' };
    expect(matchesSavedWhere(record, { type: 'notEquals', attribute: 'probability', value: 50 })).toBe(true);
    expect(matchesSavedWhere(record, { type: 'notNull', attribute: 'bidarLeadSourceId' })).toBe(true);
    expect(matchesSavedWhere(record, { type: 'isNull', attribute: 'tags' })).toBe(true);
    expect(matchesSavedWhere(record, { type: 'notNull', attribute: 'tags' })).toBe(false);
  });
});
