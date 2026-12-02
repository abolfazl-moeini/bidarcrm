import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { NoteHashtagSettings } from '../features/settings/NoteHashtagSettings';

describe('NoteHashtagSettings', () => {
  it('creates a normalized preset hashtag', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'tag-1' });
    render(<NoteHashtagSettings />);
    fireEvent.change(screen.getByLabelText('برچسب جدید'), { target: { value: 'پیشنهادات' } });
    fireEvent.click(screen.getByRole('button', { name: 'افزودن برچسب' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarNoteHashtag', { name: '#پیشنهادات', isActive: true }));
  });
});
