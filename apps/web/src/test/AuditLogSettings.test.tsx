import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { AuditLogSettings } from '../features/settings/AuditLogSettings';

describe('AuditLogSettings', () => {
  it('filters history by event type and actor', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [
      { id: 'history-1', action: 'update', actionName: 'ویرایش', targetName: 'معامله اول', userName: 'رضا', createdAt: '2026-11-30' },
      { id: 'history-2', action: 'delete', actionName: 'حذف', targetName: 'شرکت دوم', userName: 'سارا', createdAt: '2026-11-29' },
    ] });
    render(<AuditLogSettings />);
    expect(await screen.findByText('معامله اول')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('نوع رویداد'), { target: { value: 'delete' } });
    fireEvent.change(screen.getByLabelText('کاربر'), { target: { value: 'سارا' } });
    expect(screen.getByText('شرکت دوم')).toBeInTheDocument();
    expect(screen.queryByText('معامله اول')).not.toBeInTheDocument();
  });
});
