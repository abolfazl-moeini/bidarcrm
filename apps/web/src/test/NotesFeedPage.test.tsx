import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { NotesFeedPage } from '../pages/NotesFeedPage';

describe('NotesFeedPage', () => {
  it('filters notes by hashtag and posts a linked team comment', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.startsWith('/BidarNoteHashtag')
      ? { list: [{ id: 'tag-1', name: '#پیگیری_فوری' }] }
      : { list: [
        { id: 'note-1', post: 'قیمت نهایی #پیگیری_فوری', parentType: 'Opportunity', parentId: 'deal-1', parentName: 'معامله اول', createdByName: 'رضا' },
        { id: 'note-2', post: 'ارسال قرارداد #قرارداد', parentType: 'Opportunity', parentId: 'deal-2', parentName: 'معامله دوم' },
      ] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'comment-1' });
    render(<NotesFeedPage />);
    fireEvent.click(await screen.findByRole('button', { name: '#پیگیری_فوری' }));
    expect(screen.getByText('قیمت نهایی #پیگیری_فوری')).toBeInTheDocument();
    expect(screen.queryByText('ارسال قرارداد #قرارداد')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('پاسخ به یادداشت قیمت نهایی #پیگیری_فوری'), { target: { value: 'بررسی شد' } });
    fireEvent.click(screen.getByRole('button', { name: 'ثبت پاسخ' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/Note', expect.objectContaining({ parentType: 'Note', parentId: 'note-1', post: 'بررسی شد' })));
  });
});
