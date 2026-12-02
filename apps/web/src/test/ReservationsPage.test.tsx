import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../lib/api-client';
import { ReservationsPage } from '../pages/ReservationsPage';

describe('ReservationsPage', () => {
  afterEach(() => vi.restoreAllMocks());
  it('rejects an invalid time range before submitting', async () => {
    const post = vi.spyOn(apiClient, 'post');
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    render(<ReservationsPage />);
    fireEvent.change(screen.getByLabelText('عنوان رزرو'), { target: { value: 'جلسه' } });
    fireEvent.change(screen.getByLabelText('شروع رزرو'), { target: { value: '2026-12-01T12:00' } });
    fireEvent.change(screen.getByLabelText('پایان رزرو'), { target: { value: '2026-12-01T11:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'ثبت رزرو' }));
    expect(await screen.findByRole('status')).toHaveTextContent('بازهٔ زمانی معتبر');
    expect(post).not.toHaveBeenCalled();
  });
  it('sends configured buffers with the reservation request', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'reservation-1' });
    render(<ReservationsPage />);
    fireEvent.change(screen.getByLabelText('عنوان رزرو'), { target: { value: 'جلسه با بافر' } });
    fireEvent.change(screen.getByLabelText('شروع رزرو'), { target: { value: '2026-12-01T12:00' } });
    fireEvent.change(screen.getByLabelText('پایان رزرو'), { target: { value: '2026-12-01T13:00' } });
    fireEvent.change(screen.getByLabelText('بافر قبل از رزرو'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('بافر بعد از رزرو'), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: 'ثبت رزرو' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarReservationCalendar', expect.objectContaining({ bufferBeforeMinutes: 10, bufferAfterMinutes: 15 })));
  });

  it('loads available slots from the server and fills the selected booking time', async () => {
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.includes('availableSlots')) return { list: ['2026-12-01 09:00'] } as never;
      return { list: [] } as never;
    });
    render(<ReservationsPage />);
    fireEvent.change(screen.getByLabelText('تاریخ تقویم رزرو'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'نمایش زمان‌های آزاد' }));
    fireEvent.click(await screen.findByRole('button', { name: '09:00' }));
    expect(get).toHaveBeenCalledWith(expect.stringContaining('/BidarReservationCalendar/availableSlots?'));
    expect(screen.getByLabelText('شروع رزرو')).toHaveValue('2026-12-01T09:00');
    expect(screen.getByLabelText('پایان رزرو')).toHaveValue('2026-12-01T10:00');
  });
});
