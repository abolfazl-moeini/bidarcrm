import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SmsBulkApprovalSettings } from '../features/settings/SmsBulkApprovalSettings';
import { apiClient } from '../lib/api-client';

describe('SmsBulkApprovalSettings', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('saves the approval threshold and allows a manager to review a queued campaign', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => path === '/BidarSms/approvals'
      ? { list: [{ id: 'approval-1', name: 'کمپین تست', message: 'سلام', recipientCount: 12 }] }
      : { enabled: false, bulkApprovalEnabled: false, bulkApprovalThreshold: 10 });
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async (path: string) => path === '/BidarSmsApproval/approval-1/review'
      ? { status: 'rejected' }
      : { enabled: false, bulkApprovalEnabled: true, bulkApprovalThreshold: 12 });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><SmsBulkApprovalSettings /></QueryClientProvider>);

    expect(await screen.findByText('کمپین تست')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('تأیید مدیر برای پیامک گروهی'));
    fireEvent.change(screen.getByLabelText('حدنصاب تأیید پیامک گروهی'), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره قوانین ارسال گروهی' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarSms/inbound-settings', expect.objectContaining({ bulkApprovalEnabled: true, bulkApprovalThreshold: 12 })));
    fireEvent.click(screen.getByRole('button', { name: 'رد درخواست' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarSmsApproval/approval-1/review', { decision: 'reject' }));
    expect(await screen.findByText('درخواست رد شد.')).toBeInTheDocument();
  });
});
