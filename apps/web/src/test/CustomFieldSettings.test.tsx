import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CustomFieldSettings } from '../features/settings/CustomFieldSettings';
import { apiClient } from '../lib/api-client';

describe('CustomFieldSettings', () => {
  it('creates a required custom field for a selected entity', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'field-1' });
    render(<CustomFieldSettings />);
    fireEvent.change(screen.getByLabelText('عنوان فیلد'), { target: { value: 'منبع معرفی' } });
    fireEvent.change(screen.getByLabelText('کلید فیلد'), { target: { value: 'referralSource' } });
    fireEvent.click(screen.getByLabelText('اجباری'));
    fireEvent.click(screen.getByRole('button', { name: 'افزودن فیلد سفارشی' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarCustomField', expect.objectContaining({ entityType: 'Contact', fieldKey: 'referralSource', label: 'منبع معرفی', required: true })));
  });
});
