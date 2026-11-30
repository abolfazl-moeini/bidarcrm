import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { CareCardsPage } from '../pages/CareCardsPage';

describe('CareCardsPage', () => {
  it('creates an after-sales care card with type, priority, and status', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url === '/User?maxSize=200'
      ? { list: [{ id: 'user-1', name: 'رضا' }] }
      : { list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'card-1' });
    render(<CareCardsPage />);
    fireEvent.change(screen.getByLabelText('عنوان کارت'), { target: { value: 'پیگیری نصب' } });
    fireEvent.change(screen.getByLabelText('نوع کارت'), { target: { value: 'Kanban' } });
    fireEvent.change(screen.getByLabelText('اولویت کارت'), { target: { value: 'High' } });
    fireEvent.change(await screen.findByLabelText('مسئول کارت'), { target: { value: 'user-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره کارت' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarCareCard', expect.objectContaining({ name: 'پیگیری نصب', cardType: 'Kanban', priority: 'High', status: 'New', assignedUserId: 'user-1' })));
  });

  it('requires a title before creating a card', () => {
    render(<CareCardsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره کارت' }));
    expect(screen.getByText('عنوان کارت الزامی است.')).toBeInTheDocument();
  });

  it('focuses the card title field when requested by the global quick-add menu', () => {
    const handled = vi.fn();
    render(<CareCardsPage focusCreate onFocusHandled={handled} />);
    expect(screen.getByLabelText('عنوان کارت')).toHaveFocus();
    expect(handled).toHaveBeenCalledTimes(1);
  });
});
