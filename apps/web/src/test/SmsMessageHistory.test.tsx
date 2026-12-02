import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SmsMessageHistory } from '../features/settings/SmsMessageHistory';
import { apiClient } from '../lib/api-client';

describe('SmsMessageHistory', () => {
  it('shows delivered and scheduled statuses from ACL-filtered message history', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [
      { id: 'msg-1', phoneNumber: '09120000000', body: 'سلام', status: 'delivered' },
      { id: 'msg-2', phoneNumber: '09120000001', body: 'یادآوری', status: 'scheduled', scheduledAt: '2099-06-01 10:00:00' },
    ] });
    render(<SmsMessageHistory />);
    expect(await screen.findByText('تحویل‌شده')).toBeInTheDocument();
    expect(screen.getByText('زمان‌بندی‌شده')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/BidarSmsMessage?maxSize=100&orderBy=createdAt&order=desc');
  });
});
