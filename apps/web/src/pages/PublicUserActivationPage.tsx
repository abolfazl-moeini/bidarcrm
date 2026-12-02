import React, { useState } from 'react';
import { apiClient } from '../lib/api-client';

export const PublicUserActivationPage: React.FC<{ invitationId: string }> = ({ invitationId }) => {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const activate = async () => {
    setSaving(true); setError(''); setMessage('');
    try {
      await apiClient.post(`/BidarUserInvitation/${encodeURIComponent(invitationId)}/activate`, { code: code.trim(), password });
      setMessage('حساب شما فعال شد. اکنون می‌توانید وارد شوید.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'فعال‌سازی حساب ناموفق بود.'); }
    finally { setSaving(false); }
  };
  return <main className="mx-auto mt-16 max-w-md space-y-4 rounded-xl border bg-white p-6 shadow-sm" dir="rtl">
    <h1 className="text-xl font-bold">فعال‌سازی حساب دیدار</h1>
    <label className="block space-y-1 text-sm">کد پیامکی<input aria-label="کد پیامکی" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} className="w-full rounded border p-2" dir="ltr" /></label>
    <label className="block space-y-1 text-sm">گذرواژه جدید<input aria-label="گذرواژه جدید" type="password" autoComplete="new-password" minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded border p-2" dir="ltr" /></label>
    <button type="button" disabled={saving || code.trim().length !== 6 || password.length < 12} onClick={() => void activate()} className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white disabled:opacity-50">فعال‌سازی حساب</button>
    {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}{error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
  </main>;
};
