import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QuickLogBar } from '../features/deals/components/QuickLogBar';
import { apiClient } from '../lib/api-client';

describe('QuickLogBar @mention picker (§24)', () => {
  it('offers colleagues on @ and inserts the latin username the server resolves', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/User')) {
        return { list: [{ id: 'u-sohrab', name: 'سهراب کیانی', userName: 'sohrab.kiani' }, { id: 'u-sara', name: 'سارا رضایی', userName: 'sara.rezaei' }] };
      }
      return { list: [] };
    });
    const onSubmit = vi.fn();
    render(<QuickLogBar onSubmit={onSubmit} />);
    const box = screen.getByPlaceholderText('یادداشت جدید یا نتیجه فعالیت را بنویسید...');
    fireEvent.change(box, { target: { value: 'سلام @سهراب' } });
    // jsdom selectionStart is 0 after change; simulate typing at end via keyUp with cursor
    Object.defineProperty(box, 'selectionStart', { value: 11, configurable: true });
    fireEvent.keyUp(box);
    expect(await screen.findByRole('listbox', { name: 'انتخاب همکار' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('option', { name: /سهراب کیانی/ }));
    await waitFor(() => expect((box as HTMLTextAreaElement).value).toContain('@sohrab.kiani'));
  });
});
