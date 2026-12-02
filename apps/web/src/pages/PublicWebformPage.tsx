import React, { useEffect, useState } from 'react';
import { apiClient } from '../lib/api-client';
import { safeExternalUrl } from '../lib/url';

type FormDefinition = { name: string; introText?: string; fields: Array<{ key: string; label: string }>; requiredFields: string[]; thankYouMessage?: string; redirectUrl?: string };

export const PublicWebformPage: React.FC<{ token: string }> = ({ token }) => {
  const [form, setForm] = useState<FormDefinition | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    let active = true;
    void apiClient.get<FormDefinition>(`/BidarWebformPublic/${encodeURIComponent(token)}`).then((data) => { if (active) setForm(data); }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'این فرم در دسترس نیست.'); });
    return () => { active = false; };
  }, [token]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const missing = form.requiredFields.find((key) => !values[key]?.trim());
    if (missing) { setError('فیلدهای اجباری را کامل کنید.'); return; }
    setError('');
    try {
      await apiClient.post(`/BidarWebformPublic/${encodeURIComponent(token)}/submit`, { data: values });
      const redirectUrl = safeExternalUrl(form.redirectUrl);
      if (redirectUrl) { window.location.assign(redirectUrl); return; }
      setSubmitted(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ثبت فرم ناموفق بود.'); }
  };
  return <main dir="rtl" className="mx-auto min-h-screen max-w-2xl bg-slate-50 p-4 sm:p-8"><section className="space-y-5 rounded-2xl border bg-white p-6 shadow-sm">
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {submitted ? <p role="status" className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">{form?.thankYouMessage || 'درخواست شما با موفقیت ثبت شد.'}</p> : form ? <>
      <header><h1 className="text-xl font-bold">{form.name}</h1>{form.introText && <p className="mt-2 text-sm text-slate-600">{form.introText}</p>}</header>
      <form className="space-y-4" onSubmit={(event) => void submit(event)}>{form.fields.map((field) => <label key={field.key} className="grid gap-1 text-sm">{field.label}{form.requiredFields.includes(field.key) && <span className="sr-only">الزامی</span>}<textarea aria-label={field.label} aria-required={form.requiredFields.includes(field.key)} rows={field.key === 'description' ? 4 : 1} value={values[field.key] || ''} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} className="rounded-lg border p-2" /></label>)}<button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white">ثبت درخواست</button></form>
    </> : !error && <p role="status" className="text-sm text-slate-500">در حال بارگذاری فرم…</p>}
  </section></main>;
};
