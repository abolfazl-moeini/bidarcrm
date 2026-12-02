import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SmsModal } from '../components/common/SmsModal';
import { apiClient } from '../lib/api-client';

describe('SmsModal A11y & Escape (C2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders dialog role and closes on Escape key', () => {
    const onClose = vi.fn();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <SmsModal
          isOpen={true}
          recipientPhone="09123456789"
          recipientName="علی"
          onClose={onClose}
        />
      </QueryClientProvider>
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('requires explicit confirmation and sends personalized bulk recipients', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><SmsModal isOpen onClose={vi.fn()} bulkRecipients={[
      { phoneNumber: '09120000001', contactName: 'علی' }, { phoneNumber: '09120000002', contactName: 'سارا' },
    ]} /></QueryClientProvider>);
    fireEvent.change(screen.getByLabelText(/متن پیامک/), { target: { value: 'سلام {contactName}' } });
    const send = screen.getByRole('button', { name: 'ارسال پیامک' });
    fireEvent.click(send);
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'تأیید ارسال گروهی به ۲ مخاطب' }));
    fireEvent.click(send);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarSms/send', expect.objectContaining({
      message: 'سلام {contactName}',
      recipients: [
        { phoneNumber: '09120000001', contactName: 'علی' },
        { phoneNumber: '09120000002', contactName: 'سارا' },
      ],
    })));
  });

  it('replaces hash bracket tokens in a selected template', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'welcome', name: 'Welcome', body: 'سلام [#contactName] از [#accountName]' }] });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><SmsModal isOpen recipientName="علی" accountName="امید" onClose={vi.fn()} /></QueryClientProvider>);
    await screen.findByRole('option', { name: 'Welcome' });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'welcome' } });
    await waitFor(() => expect(screen.getByLabelText(/متن پیامک/)).toHaveValue('سلام علی از امید'));
  });

  it('sends a future schedule time with the SMS request', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true, status: 'scheduled' });
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><SmsModal isOpen recipientPhone="09120000000" onClose={vi.fn()} /></QueryClientProvider>);
    const localDateTime = '2099-06-01T10:00';
    fireEvent.change(screen.getByLabelText(/متن پیامک/), { target: { value: 'یادآوری' } });
    fireEvent.change(screen.getByLabelText('زمان‌بندی ارسال پیامک'), { target: { value: localDateTime } });
    fireEvent.click(screen.getByRole('button', { name: 'ارسال پیامک' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarSms/send', expect.objectContaining({
      phone: '09120000000', message: 'یادآوری', scheduledAt: new Date(localDateTime).toISOString(),
    })));
  });
});
