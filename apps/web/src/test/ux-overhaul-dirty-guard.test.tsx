import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Plan 3 Micro-UX — dirty-guard + Ctrl/Cmd+Enter (RED first).
describe('useDirtyGuard', () => {
  it('closes immediately when pristine, confirms when dirty', async () => {
    const { DirtyGuardProbe } = await import('./DirtyGuardProbe');
    const onClose = vi.fn();
    render(<DirtyGuardProbe isDirty={false} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'بستن' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks for confirmation when the form is dirty', async () => {
    const { DirtyGuardProbe } = await import('./DirtyGuardProbe');
    const onClose = vi.fn();
    render(<DirtyGuardProbe isDirty onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'بستن' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText(/تغییرات ذخیره‌نشده/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'بستن بدون ذخیره' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('submits the lead form with Ctrl+Enter from the description', async () => {
    const { apiClient } = await import('../lib/api-client');
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'lead-1' });
    const { LeadCreateModal } = await import('../features/leads/components/LeadCreateModal');
    const onClose = vi.fn();
    render(<LeadCreateModal isOpen onClose={onClose} />);
    fireEvent.change(screen.getByLabelText(/نام خانوادگی/), { target: { value: 'رضایی' } });
    const desc = screen.getByLabelText('توضیحات اولیه');
    fireEvent.change(desc, { target: { value: 'یادداشت مهم' } });
    fireEvent.keyDown(desc, { key: 'Enter', ctrlKey: true });
    expect(post).toHaveBeenCalledWith('/Lead', expect.objectContaining({ lastName: 'رضایی' }));
    vi.restoreAllMocks();
  });
});
