import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { SmsLineSettings } from '../features/settings/SmsLineSettings';

function renderWithClient() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><SmsLineSettings /></QueryClientProvider>);
}

describe('SMS line settings', () => {
  it('keeps API keys write-only in the displayed line list', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'line-1', name: 'پشتیبانی', provider: 'Kavenegar', senderLine: '10008000', isDefault: true, hasApiKey: true, apiKeyMasked: '••••••••' }] });
    renderWithClient();
    expect(await screen.findByText(/کلید ••••••••/)).toBeInTheDocument();
    expect(screen.queryByText(/secret-api-key/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('کلید API پیامک')).toHaveAttribute('type', 'password');
  });

  it('saves a line with its default status and clears the secret input', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'line-2', name: 'فروش', provider: 'Kavenegar', isDefault: true, hasApiKey: true, apiKeyMasked: '••••••••' });
    renderWithClient();
    fireEvent.change(screen.getByLabelText('نام خط پیامک'), { target: { value: 'فروش' } });
    fireEvent.change(screen.getByLabelText('کلید API پیامک'), { target: { value: 'secret-value' } });
    fireEvent.click(screen.getByLabelText('تنظیم به‌عنوان خط پیش‌فرض'));
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره خط پیامک' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarSmsLines', expect.objectContaining({ name: 'فروش', apiKey: 'secret-value', isDefault: true })));
    expect(await screen.findByText('خط پیامک ذخیره شد.')).toBeInTheDocument();
    expect(screen.getByLabelText('کلید API پیامک')).toHaveValue('');
  });

  it('saves a Mediana line with the selected provider', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'line-3', name: 'مدیانا', provider: 'Mediana', isDefault: false, hasApiKey: true, apiKeyMasked: '••••••••' });
    renderWithClient();
    fireEvent.change(screen.getByLabelText('سرویس‌دهنده پیامک'), { target: { value: 'Mediana' } });
    fireEvent.change(screen.getByLabelText('نام خط پیامک'), { target: { value: 'مدیانا' } });
    fireEvent.change(screen.getByLabelText('کلید API پیامک'), { target: { value: 'mediana-secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره خط پیامک' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarSmsLines', expect.objectContaining({ provider: 'Mediana', name: 'مدیانا', apiKey: 'mediana-secret' })));
  });

  it('requires a destination number and requests a test send for the selected line', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'line-4', name: 'آزمایشی', provider: 'Mediana', isDefault: false, hasApiKey: true, apiKeyMasked: '••••••••' }] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });
    renderWithClient();
    const send = await screen.findByRole('button', { name: 'تست ارسال' });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('شماره آزمایشی آزمایشی'), { target: { value: '09120000000' } });
    fireEvent.click(send);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarSmsLines/test', { id: 'line-4', phone: '09120000000' }));
  });
});
