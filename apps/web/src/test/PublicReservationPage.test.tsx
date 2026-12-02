import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../lib/api-client';
import { PublicReservationPage } from '../pages/PublicReservationPage';

describe('PublicReservationPage', () => {
  afterEach(() => vi.restoreAllMocks());
  it('loads public free slots and submits a selected appointment', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: ['2026-12-01 09:00'], durationMinutes: 60 });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ message: 'درخواست رزرو ثبت شد.' });
    render(<PublicReservationPage token={'a'.repeat(64)} />);
    fireEvent.change(screen.getByLabelText('تاریخ رزرو عمومی'), { target: { value: '2026-12-01' } });
    fireEvent.click(await screen.findByRole('button', { name: '09:00' }));
    fireEvent.change(screen.getByLabelText('نام رزروکننده'), { target: { value: 'مریم رضایی' } });
    fireEvent.change(screen.getByLabelText('همراه رزروکننده'), { target: { value: '09123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'ثبت درخواست رزرو' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`/BidarReservationPublic/${'a'.repeat(64)}/book`, { date: '2026-12-01', startAt: '2026-12-01 09:00:00', name: 'مریم رضایی', phone: '09123456789' }));
    expect(await screen.findByRole('status')).toHaveTextContent('درخواست رزرو ثبت شد');
  });

  it('rejects an invalid mobile number without submitting', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: ['2026-12-01 09:00'], durationMinutes: 60 });
    const post = vi.spyOn(apiClient, 'post');
    render(<PublicReservationPage token={'b'.repeat(64)} />);
    fireEvent.change(screen.getByLabelText('تاریخ رزرو عمومی'), { target: { value: '2026-12-01' } });
    fireEvent.click(await screen.findByRole('button', { name: '09:00' }));
    fireEvent.change(screen.getByLabelText('نام رزروکننده'), { target: { value: 'مریم رضایی' } });
    fireEvent.change(screen.getByLabelText('همراه رزروکننده'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: 'ثبت درخواست رزرو' }));
    expect(await screen.findByRole('status')).toHaveTextContent('شماره همراه معتبر');
    expect(post).not.toHaveBeenCalled();
  });

  it('uses a personalized link to prefill and lock the existing contact details', async () => {
    const contactToken = 'c'.repeat(64);
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: ['2026-12-01 09:00'], durationMinutes: 60, contact: { id: 'contact-1', name: 'سارا رضایی', phone: '+982188877766' } });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ message: 'رزرو ثبت شد.' });
    render(<PublicReservationPage token={'a'.repeat(64)} contactToken={contactToken} />);
    fireEvent.change(screen.getByLabelText('تاریخ رزرو عمومی'), { target: { value: '2026-12-01' } });
    fireEvent.click(await screen.findByRole('button', { name: '09:00' }));
    expect(await screen.findByLabelText('نام رزروکننده')).toHaveValue('سارا رضایی');
    expect(screen.getByLabelText('نام رزروکننده')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('همراه رزروکننده')).toHaveValue('+982188877766');
    fireEvent.click(screen.getByRole('button', { name: 'ثبت درخواست رزرو' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`/BidarReservationPublic/${'a'.repeat(64)}/book`, expect.objectContaining({ contactToken })));
  });
});
