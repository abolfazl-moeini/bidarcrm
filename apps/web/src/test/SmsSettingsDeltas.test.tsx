import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { SmsLineSettings } from '../features/settings/SmsLineSettings';
import { SmsRulesSettings } from '../features/settings/SmsRulesSettings';

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('SMS settings deltas (§37)', () => {
  it('reveals the GET inbound webhook URL from the line gear menu and copies it', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'line-9', name: 'مدیانا', provider: 'Mediana', isDefault: false, hasApiKey: true, apiKeyMasked: '••••••••' }] });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(window.navigator, { clipboard: { writeText } });
    renderWithClient(<SmsLineSettings />);
    fireEvent.click(await screen.findByRole('button', { name: 'تنظیمات خط مدیانا' }));
    expect(await screen.findByText(/\/api\/v1\/BidarSms\/inbound/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'کپی آدرس وب‌هوک' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/api/v1/BidarSms/inbound')));
  });

  it('surfaces provider test-send failures without crashing', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'line-4', name: 'آزمایشی', provider: 'Mediana', isDefault: false, hasApiKey: true, apiKeyMasked: '••••••••' }] });
    vi.spyOn(apiClient, 'post').mockResolvedValue({ success: false, provider: 'Mediana', error: 'provider rejected request' });
    renderWithClient(<SmsLineSettings />);
    fireEvent.change(await screen.findByLabelText('شماره آزمایشی آزمایشی'), { target: { value: '09120000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'تست ارسال' }));
    expect(await screen.findByText(/ارسال آزمایشی ناموفق بود/)).toBeInTheDocument();
  });

  it('creates inbound rules with exact keyword matching', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'rule-9' });
    renderWithClient(<SmsRulesSettings />);
    fireEvent.change(screen.getByLabelText('نام قانون'), { target: { value: 'ثبت نام محصول' } });
    fireEvent.change(screen.getByLabelText('کلیدواژه ورودی'), { target: { value: '۱' } });
    fireEvent.change(screen.getByLabelText('نوع تطبیق'), { target: { value: 'exact' } });
    fireEvent.change(screen.getByLabelText('پاسخ خودکار'), { target: { value: 'ثبت شد' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره قانون پیامک' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarSmsRule', expect.objectContaining({ matchType: 'exact', keyword: '۱' })));
  });
});
