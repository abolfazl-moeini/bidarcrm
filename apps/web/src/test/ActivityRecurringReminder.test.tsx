import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ActivityCreateModal } from '../features/activities/components/ActivityCreateModal';
import { apiClient } from '../lib/api-client';

function renderModal() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><ActivityCreateModal isOpen onClose={vi.fn()} /></QueryClientProvider>);
}

describe('ActivityCreateModal recurring + reminder (§25)', () => {
  it('toggles repeat and reminder and posts a native Reminder on save', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async (url: string) => {
      if (url === '/Task') return { id: 'task-r1', name: 'پیگیری دوره‌ای', status: 'Not Started' };
      if (url === '/Reminder') return { id: 'rem-1' };
      return { id: 'x' };
    });
    renderModal();
    fireEvent.change(screen.getByPlaceholderText('عنوان کار یا فعالیت را وارد کنید...'), { target: { value: 'پیگیری دوره‌ای' } });
    fireEvent.click(screen.getByLabelText('این فعالیت تکرار شود'));
    expect(screen.getByLabelText('تکرار فعالیت')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('یادآور'));
    expect(screen.getByLabelText('دقایق پیش از موعد')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'ثبت فعالیت' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/Task', expect.anything()));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/Reminder', expect.objectContaining({ entityType: 'Task', entityId: 'task-r1', type: 'Popup' })));
  });
});
