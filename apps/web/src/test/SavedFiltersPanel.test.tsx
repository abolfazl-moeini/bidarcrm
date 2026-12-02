import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../lib/api-client';
import { SavedFiltersPanel } from '../features/saved-filters/SavedFiltersPanel';

describe('SavedFiltersPanel opportunity rules', () => {
  afterEach(() => vi.restoreAllMocks());
  it('saves probability and tag-presence conditions as an AND filter', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'filter-1', where: { type: 'and', value: [] } });
    render(<SavedFiltersPanel entityType="Opportunity" onApply={() => {}} />);
    fireEvent.change(screen.getByLabelText('فیلد قاعده 1'), { target: { value: 'probability' } });
    fireEvent.change(screen.getByLabelText('عملگر قاعده 1'), { target: { value: 'greaterThan' } });
    fireEvent.change(screen.getByLabelText('مقدار قاعده 1'), { target: { value: '60' } });
    fireEvent.click(screen.getByRole('button', { name: 'قاعده' }));
    fireEvent.change(screen.getByLabelText('فیلد قاعده 2'), { target: { value: 'tags' } });
    fireEvent.change(screen.getByLabelText('عملگر قاعده 2'), { target: { value: 'isSet' } });
    fireEvent.change(screen.getByLabelText('نام فیلتر'), { target: { value: 'Deals with high probability and a tag' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره و اعمال' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarSavedFilter', expect.objectContaining({
      entityType: 'Opportunity', logicalOperator: 'AND',
      rules: [{ field: 'probability', operator: 'greaterThan', value: '60' }, { field: 'tags', operator: 'isSet' }],
    })));
  });
});
