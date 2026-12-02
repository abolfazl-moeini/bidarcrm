import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PaymentAutomationSettings } from '../features/settings/PaymentAutomationSettings';
import { apiClient } from '../lib/api-client';

describe('PaymentAutomationSettings', () => {
  it('loads, validates, and saves installment follow-up and SMS reminders', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ followUpEnabled: false, followUpDays: 3, smsReminderEnabled: false, smsReminderDays: 1, smsReminderTemplate: '' });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });
    render(<PaymentAutomationSettings />);
    fireEvent.click(await screen.findByLabelText('ایجاد خودکار فعالیت پیگیری'));
    fireEvent.click(screen.getByLabelText('ارسال پیامک یادآوری'));
    fireEvent.change(screen.getByLabelText('قالب پیامک یادآوری'), { target: { value: 'سررسید قسط شما نزدیک است' } });
    fireEvent.click(screen.getByLabelText('فعال‌سازی پرداخت آنلاین زرین‌پال'));
    fireEvent.change(screen.getByLabelText('شناسه پذیرنده زرین‌پال'), { target: { value: 'merchant-1' } });
    fireEvent.change(screen.getByLabelText('نشانی بازگشت پرداخت'), { target: { value: 'https://crm.example.test/api/v1/BidarPayment/callback' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره تنظیمات پرداخت' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarPayment/automation-settings', expect.objectContaining({ followUpEnabled: true, smsReminderEnabled: true, smsReminderTemplate: 'سررسید قسط شما نزدیک است', gatewayEnabled: true, zarinpalMerchantId: 'merchant-1', callbackUrl: 'https://crm.example.test/api/v1/BidarPayment/callback' })));
  });
});
