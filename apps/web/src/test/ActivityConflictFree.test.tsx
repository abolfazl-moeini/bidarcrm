import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ActivityCreateModal } from '../features/activities/components/ActivityCreateModal';
import { apiClient } from '../lib/api-client';

describe('ActivityCreateModal conflict-free scheduling (§26)', () => {
  it('shows daily program panel, 15-minute slots, duration and collapsible description', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('/Task?')) return { list: [{ id: 't1', name: 'جلسه ۱۰ صبح', dateStart: '2026-05-01 10:00:00', dateEnd: '2026-05-01 10:30:00' }] };
      return { list: [] };
    });
    vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'new-1', name: 'پیگیری', status: 'Not Started' });
    render(<ActivityCreateModal isOpen onClose={() => {}} />);
    expect(await screen.findByText('برنامه روزانه')).toBeInTheDocument();
    expect(screen.getByLabelText('ساعت')).toBeInTheDocument();
    expect(screen.getByLabelText('مدت انجام فعالیت (دقیقه)')).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'آیا فعالیت نیاز به توضیح دارد؟' });
    fireEvent.click(toggle);
    expect(screen.getByPlaceholderText('نکات تکمیلی برای انجام کار...')).toBeInTheDocument();
  });
});
