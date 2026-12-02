import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { WebformSettings } from '../features/settings/WebformSettings';

describe('WebformSettings', () => {
  afterEach(() => vi.restoreAllMocks());

  it('creates an active public lead form with required fields and round-robin users', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'user-1', name: 'کارشناس یک', isActive: true }] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'form-1', url: `/app/webform/${'a'.repeat(64)}` });
    render(<WebformSettings />);
    fireEvent.change(screen.getByLabelText('نام فرم وب'), { target: { value: 'درخواست مشاوره' } });
    fireEvent.change(screen.getByLabelText('پیشوند عنوان فرم'), { target: { value: 'لید سایت' } });
    fireEvent.click(await screen.findByLabelText('کارشناس یک'));
    fireEvent.click(screen.getByRole('button', { name: 'افزودن وب‌فرم جدید' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarWebform', expect.objectContaining({ name: 'درخواست مشاوره', outputEntity: 'Lead', titlePrefix: 'لید سایت', requiredFields: ['name', 'phoneNumber'], assigneeIds: ['user-1'] })));
    expect(await screen.findByLabelText('اشتراک‌گذاری')).toBeInTheDocument();
    expect((screen.getByLabelText('کد iframe') as HTMLTextAreaElement).value).toContain('/app/webform/');
  });
});
