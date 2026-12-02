import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../lib/api-client';
import { ReservationSettings } from '../features/settings/ReservationSettings';

describe('ReservationSettings', () => {
  afterEach(() => vi.restoreAllMocks());
  it('loads calendar settings and persists enabled hours and buffers', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => path.includes('BidarReservation')
      ? { enabled: false, durationMinutes: 60, startTime: '09:00', endTime: '17:00', bufferBeforeMinutes: 0, bufferAfterMinutes: 0 } as never
      : { list: [] } as never);
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ publicUrl: '/app/reserve/secure-token' });
    render(<ReservationSettings />);
    fireEvent.click(await screen.findByLabelText('فعال‌سازی رزرواسیون'));
    fireEvent.change(screen.getByLabelText('شروع ساعت کاری رزرو'), { target: { value: '10:00' } });
    fireEvent.change(screen.getByLabelText('بافر عمومی قبل رزرو'), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره تنظیمات رزرو' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarReservation/settings', expect.objectContaining({ enabled: true, startTime: '10:00', bufferBeforeMinutes: 15 })));
    expect(await screen.findByRole('link', { name: '/app/reserve/secure-token' })).toBeInTheDocument();
  });
});
