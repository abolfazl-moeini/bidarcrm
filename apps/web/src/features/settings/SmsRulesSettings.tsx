import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';

type SmsRule = { id: string; name: string; keyword: string; replyText: string; matchType?: 'contains' | 'exact'; isActive: boolean };
type InboundSettings = { enabled: boolean; hasHmacSecret: boolean; hmacSecretMasked: string };

export const SmsRulesSettings: React.FC = () => {
  const [rules, setRules] = useState<SmsRule[]>([]);
  const [name, setName] = useState('');
  const [keyword, setKeyword] = useState('');
  const [matchType, setMatchType] = useState<'contains' | 'exact'>('contains');
  const [replyText, setReplyText] = useState('');
  const [addSender, setAddSender] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [inboundSettings, setInboundSettings] = useState<InboundSettings>({ enabled: false, hasHmacSecret: false, hmacSecretMasked: '' });
  const [hmacSecret, setHmacSecret] = useState('');

  const load = async () => {
    try {
      const result = await apiClient.get<{ list: SmsRule[] }>('/BidarSmsRule?maxSize=50');
      setRules(result.list || []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'بارگذاری قوانین پیامک ناموفق بود.');
    }
  };

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    apiClient.get<InboundSettings>('/BidarSms/inbound-settings').then((settings) => setInboundSettings({
      enabled: settings.enabled === true,
      hasHmacSecret: settings.hasHmacSecret === true,
      hmacSecretMasked: settings.hmacSecretMasked || '',
    })).catch(() => undefined);
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !name.trim() || !keyword.trim() || !replyText.trim()) return;
    setBusy(true);
    setMessage('');
    try {
      const rule = await apiClient.post<SmsRule>('/BidarSmsRule', {
        name: name.trim(), keyword: keyword.trim(), replyText: replyText.trim(), matchType, isActive: true, addSender,
      });
      setRules((current) => [...current, rule]);
      setName(''); setKeyword(''); setReplyText(''); setAddSender(false); setMatchType('contains');
      setMessage('قانون پیامک ذخیره شد.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'ذخیره قانون پیامک ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (rule: SmsRule) => {
    try {
      const isActive = !rule.isActive;
      await apiClient.put(`/BidarSmsRule/${encodeURIComponent(rule.id)}`, { isActive });
      setRules((current) => current.map((item) => item.id === rule.id ? { ...item, isActive } : item));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'به‌روزرسانی قانون ناموفق بود.');
    }
  };

  const saveInbound = async () => {
    setBusy(true); setMessage('');
    try {
      const updated = await apiClient.post<InboundSettings>('/BidarSms/inbound-settings', { enabled: inboundSettings.enabled, ...(hmacSecret.trim() ? { hmacSecret: hmacSecret.trim() } : {}) });
      setInboundSettings({ enabled: updated.enabled === true, hasHmacSecret: updated.hasHmacSecret === true, hmacSecretMasked: updated.hmacSecretMasked || '' }); setHmacSecret(''); setMessage('تنظیمات پیامک ورودی ذخیره شد.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'ذخیره تنظیمات پیامک ورودی ناموفق بود.');
    } finally { setBusy(false); }
  };

  return <section aria-label="قوانین پیامک ورودی" className="space-y-4 rounded-xl border bg-white p-4 dark:bg-slate-900">
    <header><h3 className="font-semibold">قوانین پیامک ورودی</h3><p className="mt-1 text-xs text-slate-500">برای پیامک‌های دریافتی، با تطبیق کلیدواژه پاسخ خودکار ارسال می‌شود.</p></header>
    <div className="space-y-3 rounded-lg border p-3">
      <label className="flex items-center gap-2 text-sm"><input aria-label="فعال‌سازی وب‌هوک پیامک ورودی" type="checkbox" checked={inboundSettings.enabled} onChange={(event) => setInboundSettings((current) => ({ ...current, enabled: event.target.checked }))} />فعال‌سازی دریافت پیامک و پاسخ خودکار</label>
      <label className="block space-y-1 text-sm">رمز HMAC جدید<input aria-label="رمز HMAC پیامک ورودی" type="password" autoComplete="new-password" value={hmacSecret} onChange={(event) => setHmacSecret(event.target.value)} className="block w-full rounded border p-2" /></label>
      {inboundSettings.hasHmacSecret && <p className="text-xs text-slate-500">رمز ذخیره‌شده: <span dir="ltr">{inboundSettings.hmacSecretMasked}</span></p>}
      <p className="text-xs text-slate-500" dir="ltr">{window.location.origin}/api/v1/BidarSms/inbound</p>
      <button type="button" onClick={() => void saveInbound()} disabled={busy} className="rounded border px-4 py-2 text-sm">ذخیره تنظیمات ورودی</button>
    </div>
    <form onSubmit={save} className="grid gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800 sm:grid-cols-2">
      <label className="space-y-1 text-sm">نام قانون<input aria-label="نام قانون" value={name} onChange={(event) => setName(event.target.value)} className="block w-full rounded border p-2" /></label>
      <label className="space-y-1 text-sm">کلیدواژه ورودی<input aria-label="کلیدواژه ورودی" value={keyword} onChange={(event) => setKeyword(event.target.value)} className="block w-full rounded border p-2" /></label>
      <label className="space-y-1 text-sm">نوع تطبیق<select aria-label="نوع تطبیق" value={matchType} onChange={(event) => setMatchType(event.target.value as 'contains' | 'exact')} className="block w-full rounded border p-2"><option value="contains">شامل باشد</option><option value="exact">دقیقاً برابر</option></select></label>
      <label className="space-y-1 text-sm sm:col-span-2">پاسخ خودکار<textarea aria-label="پاسخ خودکار" value={replyText} onChange={(event) => setReplyText(event.target.value)} className="block w-full rounded border p-2" /></label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input aria-label="ثبت فرستنده در مخاطبان" type="checkbox" checked={addSender} onChange={(event) => setAddSender(event.target.checked)} />ثبت فرستنده به‌عنوان شخص در صورت نبودن مخاطب</label>
      <button type="submit" disabled={busy || !name.trim() || !keyword.trim() || (!replyText.trim() && !addSender)} className="w-fit rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'در حال ذخیره…' : 'ذخیره قانون پیامک'}</button>
    </form>
    {message && <p role="status" className="text-sm">{message}</p>}
    <ul className="divide-y rounded-lg border">{rules.map((rule) => <li key={rule.id} className="flex items-center justify-between gap-3 p-3 text-sm"><span><strong>{rule.name}</strong><span className="mr-2 text-slate-500">{rule.keyword} ← {rule.replyText}</span></span><button type="button" aria-label={`${rule.isActive ? 'غیرفعال‌کردن' : 'فعال‌کردن'} ${rule.name}`} aria-pressed={rule.isActive} onClick={() => void toggle(rule)} className="rounded border px-3 py-1">{rule.isActive ? 'فعال' : 'غیرفعال'}</button></li>)}</ul>
    {!rules.length && <p className="text-sm text-slate-500">هنوز قانونی تعریف نشده است.</p>}
  </section>;
};
