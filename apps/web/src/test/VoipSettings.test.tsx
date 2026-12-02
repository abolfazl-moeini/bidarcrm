import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { VoipSettings } from '../features/settings/VoipSettings';

describe('VoipSettings', () => {
  it('loads masked credentials and saves a new write-only secret', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ enabled: true, allowedIps: '10.0.0.8', hasWebhookSecret: true, webhookSecretMasked: '••••••••' });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true, enabled: true, allowedIps: '10.0.0.8', hasWebhookSecret: true, webhookSecretMasked: '••••••••' });
    render(<VoipSettings />);
    expect(await screen.findByText('••••••••')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('رمز وب‌هوک جدید'), { target: { value: 'new-secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره تنظیمات ویپ' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarVoip/settings', expect.objectContaining({ webhookSecret: 'new-secret', enabled: true, allowedIps: '10.0.0.8' })));
  });

  it('uses the protected test endpoint and dispatches the caller popup event', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ enabled: true, allowedIps: '', hasWebhookSecret: true, webhookSecretMasked: '••••••••' });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ found: true, callerName: 'مریم رضایی', callerPhone: '09120000000', contactId: 'contact-1' });
    const received = vi.fn();
    window.addEventListener('bidar:incoming_call', received);
    render(<VoipSettings />);
    fireEvent.change(await screen.findByLabelText('شماره آزمایشی'), { target: { value: '09120000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'ارسال تماس آزمایشی' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarVoip/settings/test', { phone: '09120000000' }));
    expect(received).toHaveBeenCalled();
    window.removeEventListener('bidar:incoming_call', received);
  });
});
