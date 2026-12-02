import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { PublicWebformPage } from '../pages/PublicWebformPage';

describe('PublicWebformPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renders a published form and submits only its configured fields', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ name: 'درخواست مشاوره', fields: [{ key: 'name', label: 'نام' }, { key: 'phoneNumber', label: 'شماره تماس' }], requiredFields: ['name', 'phoneNumber'], thankYouMessage: 'ثبت شد' });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'lead-1' });
    render(<PublicWebformPage token={'c'.repeat(64)} />);
    fireEvent.change(await screen.findByLabelText('نام'), { target: { value: 'سارا رضایی' } });
    fireEvent.change(screen.getByLabelText('شماره تماس'), { target: { value: '09120000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'ثبت درخواست' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`/BidarWebformPublic/${'c'.repeat(64)}/submit`, { data: { name: 'سارا رضایی', phoneNumber: '09120000000' } }));
    expect(await screen.findByRole('status')).toHaveTextContent('ثبت شد');
  });

  it('requires configured required fields before submitting', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ name: 'درخواست', fields: [{ key: 'name', label: 'نام' }], requiredFields: ['name'] });
    const post = vi.spyOn(apiClient, 'post');
    render(<PublicWebformPage token={'d'.repeat(64)} />);
    fireEvent.click(await screen.findByRole('button', { name: 'ثبت درخواست' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('فیلدهای اجباری');
    expect(post).not.toHaveBeenCalled();
  });
});
