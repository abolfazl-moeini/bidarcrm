import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';

type SmsLine = { id: string; name: string; provider: 'Kavenegar' | 'Mediana'; senderLine?: string; isDefault: boolean; hasApiKey: boolean; apiKeyMasked: string };

export const SmsLineSettings: React.FC = () => {
  const [lines, setLines] = useState<SmsLine[]>([]);
  const [name, setName] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [senderLine, setSenderLine] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [provider, setProvider] = useState<'Kavenegar' | 'Mediana'>('Kavenegar');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [testPhone, setTestPhone] = useState('');
  const [openSettingsId, setOpenSettingsId] = useState('');
  const [copied, setCopied] = useState(false);
  const inboundWebhookUrl = typeof window === 'undefined' ? '/api/v1/BidarSms/inbound' : `${window.location.origin}/api/v1/BidarSms/inbound`;
  const copyWebhookUrl = async () => {
    try {
      await window.navigator.clipboard.writeText(inboundWebhookUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage('کپی آدرس وب‌هوک ناموفق بود.');
    }
  };
  const load = async () => {
    try { const result = await apiClient.get<{ list: SmsLine[] }>('/BidarSmsLines'); setLines(result.list || []); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'دریافت خطوط پیامک ناموفق بود.'); }
  };
  useEffect(() => { void load(); }, []);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !apiKey.trim() || busy) return;
    setBusy(true); setMessage('');
    try {
      const line = await apiClient.post<SmsLine>('/BidarSmsLines', { name: name.trim(), provider, apiKey: apiKey.trim(), senderLine: senderLine.trim(), isDefault });
      setLines((current) => [...current.filter((item) => !line.isDefault || !item.isDefault), line]);
      setName(''); setApiKey(''); setSenderLine(''); setIsDefault(false); setMessage('خط پیامک ذخیره شد.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'ذخیره خط پیامک ناموفق بود.'); }
    finally { setBusy(false); }
  };
  const sendTest = async (line: SmsLine) => {
    if (!testPhone.trim() || busy) return;
    setBusy(true); setMessage('');
    try {
      const result = await apiClient.post<{ success: boolean; error?: string }>('/BidarSmsLines/test', { id: line.id, phone: testPhone.trim() });
      if (result.success) setMessage(`پیام آزمایشی با خط «${line.name}» ارسال شد.`);
      else setMessage(`ارسال آزمایشی ناموفق بود: ${result.error || 'خطای ارائه‌دهنده'}`);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'ارسال پیام آزمایشی ناموفق بود.'); }
    finally { setBusy(false); }
  };
  return <section aria-label="خطوط پیامک" className="space-y-4 rounded-xl border bg-white p-4 dark:bg-slate-900">
    <header><h3 className="font-semibold">شماره‌های پیامک</h3><p className="mt-1 text-xs text-slate-500">کلید API فقط هنگام ذخیره ارسال می‌شود و در فهرست دوباره نمایش داده نمی‌شود.</p></header>
    <form onSubmit={save} className="grid gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800 sm:grid-cols-2">
      <label className="space-y-1 text-sm">نام خط<input aria-label="نام خط پیامک" value={name} onChange={(event) => setName(event.target.value)} className="block w-full rounded border p-2" /></label>
      <label className="space-y-1 text-sm">سرویس‌دهنده<select aria-label="سرویس‌دهنده پیامک" value={provider} onChange={(event) => setProvider(event.target.value as 'Kavenegar' | 'Mediana')} className="block w-full rounded border p-2"><option value="Kavenegar">کاوه‌نگار</option><option value="Mediana">مدیانا</option></select></label>
      <label className="space-y-1 text-sm">کلید API<input aria-label="کلید API پیامک" type="password" autoComplete="new-password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} className="block w-full rounded border p-2" /></label>
      <label className="space-y-1 text-sm">شماره ارسال<input aria-label="شماره ارسال پیامک" value={senderLine} onChange={(event) => setSenderLine(event.target.value)} className="block w-full rounded border p-2" dir="ltr" /></label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={isDefault} onChange={(event) => setIsDefault(event.target.checked)} />تنظیم به‌عنوان خط پیش‌فرض</label>
      <button type="submit" disabled={busy || !name.trim() || !apiKey.trim()} className="w-fit rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'در حال ذخیره…' : 'ذخیره خط پیامک'}</button>
    </form>
    {message && <p role="status" className="text-sm">{message}</p>}
    <ul className="divide-y rounded-lg border">{lines.map((line) => <li key={line.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"><div><strong>{line.name}</strong><p className="text-xs text-slate-500">{line.provider === 'Mediana' ? 'مدیانا' : 'کاوه‌نگار'} · {line.senderLine || 'بدون شماره ارسال'} · {line.hasApiKey ? `کلید ${line.apiKeyMasked}` : 'کلید تنظیم نشده'}</p></div><div className="flex items-center gap-2"><button type="button" aria-label={`تنظیمات خط ${line.name}`} aria-expanded={openSettingsId === line.id} onClick={() => setOpenSettingsId((current) => (current === line.id ? '' : line.id))} className="rounded border px-2 py-1" title="تنظیمات و تست ارسال پیامک">⚙</button><label className="sr-only" htmlFor={`sms-test-${line.id}`}>شماره آزمایشی {line.name}</label><input id={`sms-test-${line.id}`} aria-label={`شماره آزمایشی ${line.name}`} value={testPhone} onChange={(event) => setTestPhone(event.target.value)} placeholder="شماره موبایل آزمایشی" dir="ltr" className="w-40 rounded border px-2 py-1 text-xs" /><button type="button" disabled={busy || !testPhone.trim() || !line.hasApiKey} onClick={() => void sendTest(line)} className="rounded border px-3 py-1 text-xs disabled:opacity-50">تست ارسال</button>{line.isDefault && <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-800">پیش‌فرض</span>}</div>{openSettingsId === line.id && <div className="w-full rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800"><p className="font-semibold">تنظیمات و تست ارسال پیامک</p><p className="mt-1 text-slate-500">آدرس GET وب‌هوک پیامک ورودی:</p><p className="mt-1 break-all font-mono" dir="ltr">{inboundWebhookUrl}</p><button type="button" onClick={() => void copyWebhookUrl()} className="mt-2 rounded border px-3 py-1">{copied ? 'کپی شد' : 'کپی آدرس وب‌هوک'}</button></div>}</li>)}</ul>
    {!lines.length && <p className="text-sm text-slate-500">هنوز خط پیامکی تعریف نشده است.</p>}
  </section>;
};
