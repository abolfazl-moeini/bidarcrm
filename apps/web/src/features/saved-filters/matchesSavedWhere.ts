export type SavedWhere = { type: string; value?: unknown; attribute?: string };

export function matchesSavedWhere(record: Record<string, unknown>, condition?: SavedWhere): boolean {
  if (!condition) return true;
  if (condition.type === 'and' || condition.type === 'or') {
    const children = Array.isArray(condition.value) ? condition.value as SavedWhere[] : [];
    return condition.type === 'and' ? children.every((child) => matchesSavedWhere(record, child)) : children.some((child) => matchesSavedWhere(record, child));
  }
  const value = record[condition.attribute || ''];
  const expected = condition.value;
  switch (condition.type) {
    case 'equals': return String(value ?? '') === String(expected ?? '');
    case 'notEquals': return String(value ?? '') !== String(expected ?? '');
    case 'contains': return String(value ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    case 'greaterThan': return Number(value) > Number(expected);
    case 'lessThan': return Number(value) < Number(expected);
    case 'isNull': return value == null || value === '';
    case 'notNull': return value != null && value !== '';
    case 'greaterThanOrEquals': return new Date(String(value)).getTime() >= new Date(String(expected)).getTime();
    case 'lessThanOrEquals': return new Date(String(value)).getTime() <= new Date(String(expected)).getTime();
    default: return true;
  }
}
