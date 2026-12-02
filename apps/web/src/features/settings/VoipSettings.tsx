import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';

type Settings = { enabled: boolean; allowedIps: string; hasWebhookSecret: boolean; webhookSecretMasked: string };
const webhookUrl = `${window.location.origin}/api/v1/BidarVoip/webhook`;

export const VoipSettings: React.FC = () => {
  const [settings, setSettings] = useState<Settings>({ enabled: false, allowedIps: '', hasWebhookSecret: false, webhookSecretMasked: '' });
  const [secret, setSecret] = useState('');
  const [testPhone, setTestPhone] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let alive = true;
    apiClient.get<Settings>('/BidarVoip/settings').then((response) => { if (alive) setSettings(response); }).catch((cause: unknown) => { if (alive) setError(cause instanceof Error ? cause.message : 'دریافت تنظیمات ویپ ناموفق بود.'); });
    return () => { alive = false; };
  }, []);
  const save = async () => {
    setSaving(true); setError(''); setMessage('');
    try {
      const result = await apiClient.post<Settings>('/BidarVoip/settings', { enabled: settings.enabled, allowedIps: settings.allowedIps, ...(secret ? { webhookSecret: secret } : {}) });
      setSettings((previous) => ({ ...previous, ...result, allowedIps: result.allowedIps ?? previous.allowedIps, enabled: result.enabled ?? previous.enabled })); setSecret(''); setMessage('تنظیمات ذخیره شد.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ذخیره تنظیمات ویپ ناموفق بود.'); }
    finally { setSaving(false); }
  };
  const copyUrl = async () => {
    try { await navigator.clipboard.writeText(webhookUrl); setMessage('نشانی وب‌هوک کپی شد.'); }
    catch { setError('کپی نشانی وب‌هوک ناموفق بود.'); }
  };
  const sendTest = async () => {
    setError(''); setMessage('');
    try {
      const call = await apiClient.post<{ callerName?: string; callerPhone: string; companyName?: string; contactId?: string }>('/BidarVoip/settings/test', { phone: testPhone });
      window.dispatchEvent(new CustomEvent('bidar:incoming_call', { detail: call }));
      setMessage('تماس آزمایشی ارسال شد.');
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'ارسال تماس آزمایشی ناموفق بود.'); }
  };
  return <section className="max-w-3xl space-y-4 rounded-xl border bg-white p-5 dark:bg-slate-900" dir="rtl">
    <header><h2 className="text-lg font-bold">تنظیمات ویپ (VoIP)</h2><p className="text-sm text-slate-500">اتصال کالر آیدی و نمایش اطلاعات تماس‌گیرنده</p></header>
    <label className="flex items-center gap-2 text-sm"><input aria-label="فعال‌سازی کالر آیدی" type="checkbox" checked={settings.enabled} onChange={(event) => setSettings((previous) => ({ ...previous, enabled: event.target.checked }))} />فعال‌سازی کالر آیدی</label>
    <label className="block space-y-1 text-sm">رمز وب‌هوک جدید<input aria-label="رمز وب‌هوک جدید" type="password" value={secret} onChange={(event) => setSecret(event.target.value)} autoComplete="new-password" className="w-full rounded border p-2" /></label>
    {settings.hasWebhookSecret && <p className="text-xs text-slate-500">رمز ذخیره‌شده: <span dir="ltr">{settings.webhookSecretMasked}</span></p>}
    <label className="block space-y-1 text-sm">IPهای مجاز (هر خط یا ویرگول جداکننده)<textarea aria-label="IPهای مجاز" value={settings.allowedIps} onChange={(event) => setSettings((previous) => ({ ...previous, allowedIps: event.target.value }))} className="w-full rounded border p-2" rows={2} /></label>
    <div className="flex flex-wrap items-center gap-2"><code dir="ltr" className="rounded bg-slate-100 p-2 text-xs dark:bg-slate-800">{webhookUrl}</code><button type="button" onClick={() => void copyUrl()} className="rounded border px-3 py-2 text-xs">کپی نشانی وب‌هوک</button><button type="button" onClick={() => void save()} disabled={saving} className="rounded bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">ذخیره تنظیمات ویپ</button></div>
    <div className="flex flex-wrap gap-2"><label className="flex-1 space-y-1 text-sm">شماره آزمایشی<input aria-label="شماره آزمایشی" value={testPhone} onChange={(event) => setTestPhone(event.target.value)} dir="ltr" className="w-full rounded border p-2" /></label><button type="button" onClick={() => void sendTest()} disabled={!testPhone.trim()} className="self-end rounded border px-4 py-2 text-sm">ارسال تماس آزمایشی</button></div>
    <label className="flex items-center gap-2 text-sm"><input aria-label="نمایش همه تماس‌ها" type="checkbox" checked={localStorage.getItem('bidar_voip_show_all') === 'true'} onChange={(event) => localStorage.setItem('bidar_voip_show_all', String(event.target.checked))} />همه تماس‌ها را نمایش بده</label>
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}{message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
  </section>;
};
