import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';

type Settings = { followUpEnabled: boolean; followUpDays: number; smsReminderEnabled: boolean; smsReminderDays: number; smsReminderTemplate: string; gatewayEnabled: boolean; zarinpalMerchantId: string; callbackUrl: string };
const defaults: Settings = { followUpEnabled: false, followUpDays: 3, smsReminderEnabled: false, smsReminderDays: 1, smsReminderTemplate: '', gatewayEnabled: false, zarinpalMerchantId: '', callbackUrl: '' };

export const PaymentAutomationSettings: React.FC = () => {
  const [settings, setSettings] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    apiClient.get<Settings>('/BidarPayment/automation-settings').then((value) => { if (active) setSettings({ ...defaults, ...value }); })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : 'دریافت تنظیمات پرداخت ناموفق بود.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const update = (values: Partial<Settings>) => setSettings((current) => ({ ...current, ...values }));
  const save = async () => {
    setMessage('');
    try { await apiClient.post('/BidarPayment/automation-settings', settings); setMessage('تنظیمات پرداخت ذخیره شد.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'ذخیره تنظیمات پرداخت ناموفق بود.'); }
  };
  if (loading) return <p>در حال دریافت تنظیمات پرداخت…</p>;
  return <section aria-label="اتوماسیون مدیریت پرداخت" className="max-w-3xl space-y-4">
    <header><h2 className="text-lg font-bold">اتوماسیون مدیریت پرداخت</h2><p className="text-sm text-slate-500">پیگیری اقساط سررسیدشونده را تنظیم کنید.</p></header>
    <div className="space-y-4 rounded-xl border p-4">
      <label className="flex items-center gap-2"><input aria-label="ایجاد خودکار فعالیت پیگیری" type="checkbox" checked={settings.followUpEnabled} onChange={(event) => update({ followUpEnabled: event.target.checked })} />ایجاد خودکار فعالیت پیگیری</label>
      <label className="grid max-w-xs gap-1 text-sm">چند روز پیش از سررسید فعالیت ساخته شود؟<input aria-label="روزهای پیش از سررسید برای فعالیت" type="number" min="1" max="30" value={settings.followUpDays} onChange={(event) => update({ followUpDays: Math.max(1, Math.min(30, Number(event.target.value))) })} className="rounded border p-2" /></label>
      <label className="flex items-center gap-2"><input aria-label="ارسال پیامک یادآوری" type="checkbox" checked={settings.smsReminderEnabled} onChange={(event) => update({ smsReminderEnabled: event.target.checked })} />ارسال پیامک یادآوری</label>
      <label className="grid max-w-xs gap-1 text-sm">چند روز پیش از سررسید پیامک ارسال شود؟<input aria-label="روزهای پیش از سررسید برای پیامک" type="number" min="0" max="30" value={settings.smsReminderDays} onChange={(event) => update({ smsReminderDays: Math.max(0, Math.min(30, Number(event.target.value))) })} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">قالب پیامک یادآوری<textarea aria-label="قالب پیامک یادآوری" maxLength={500} value={settings.smsReminderTemplate} onChange={(event) => update({ smsReminderTemplate: event.target.value })} className="rounded border p-2" rows={3} placeholder="مثال: سررسید قسط {installmentAmount} در تاریخ {dueDate} است." /></label>
      <hr />
      <h3 className="font-semibold">درگاه زرین‌پال</h3>
      <label className="flex items-center gap-2"><input aria-label="فعال‌سازی پرداخت آنلاین زرین‌پال" type="checkbox" checked={settings.gatewayEnabled} onChange={(event) => update({ gatewayEnabled: event.target.checked })} />فعال‌سازی لینک پرداخت آنلاین</label>
      <label className="grid max-w-md gap-1 text-sm">شناسه پذیرنده زرین‌پال<input aria-label="شناسه پذیرنده زرین‌پال" maxLength={36} value={settings.zarinpalMerchantId} onChange={(event) => update({ zarinpalMerchantId: event.target.value })} className="rounded border p-2" /></label>
      <label className="grid max-w-md gap-1 text-sm">نشانی HTTPS بازگشت پرداخت<input aria-label="نشانی بازگشت پرداخت" type="url" value={settings.callbackUrl} onChange={(event) => update({ callbackUrl: event.target.value })} placeholder="https://crm.example.com/api/v1/BidarPayment/callback" className="rounded border p-2" /></label>
      <p className="text-xs text-slate-500">مبلغ قسط با واحد تومان به زرین‌پال فرستاده می‌شود؛ callback فقط پس از تأیید مستقیم تراکنش به‌روزرسانی می‌شود.</p>
    </div>
    {message && <p role="status">{message}</p>}
    <button type="button" onClick={() => void save()} className="rounded bg-emerald-600 px-4 py-2 font-semibold text-white">ذخیره تنظیمات پرداخت</button>
  </section>;
};
