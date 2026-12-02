import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';
import { EspoListResponse } from '../../types/espocrm';

type Settings = { enabled: boolean; assignedUserId?: string; durationMinutes: number; startTime: string; endTime: string; bufferBeforeMinutes: number; bufferAfterMinutes: number; publicUrl?: string };
type User = { id: string; name: string };
const defaults: Settings = { enabled: false, durationMinutes: 60, startTime: '09:00', endTime: '17:00', bufferBeforeMinutes: 0, bufferAfterMinutes: 0 };

export const ReservationSettings: React.FC = () => {
  const [settings, setSettings] = useState<Settings>(defaults);
  const [users, setUsers] = useState<User[]>([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    apiClient.get<Settings>('/BidarReservation/settings').then((data) => { if (active) setSettings({ ...defaults, ...data }); }).catch((error: unknown) => { if (active) setMessage(error instanceof Error ? error.message : 'دریافت تنظیمات رزرو ناموفق بود.'); });
    apiClient.get<EspoListResponse<User>>('/User?maxSize=200&where[0][type]=equals&where[0][attribute]=isActive&where[0][value]=true').then((data) => { if (active) setUsers(data.list || []); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((current) => ({ ...current, [key]: value }));
  const save = async () => {
    try { const result = await apiClient.post<{ publicUrl: string }>('/BidarReservation/settings', settings); setSettings((current) => ({ ...current, publicUrl: result.publicUrl })); setMessage('تنظیمات رزرواسیون ذخیره شد.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'ذخیره تنظیمات رزرو ناموفق بود.'); }
  };
  return <section className="space-y-4" dir="rtl" aria-label="تنظیمات رزرواسیون">
    <header><h2 className="text-lg font-bold">رزرواسیون</h2><p className="text-sm text-slate-500">تقویم رزرو و زمان‌های آزاد عمومی را تنظیم کنید.</p></header>
    <div className="grid gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-3">
      <label className="flex items-center gap-2 text-sm"><input aria-label="فعال‌سازی رزرواسیون" type="checkbox" checked={settings.enabled} onChange={(event) => update('enabled', event.target.checked)} />فعال‌سازی رزرواسیون</label>
      <label className="grid gap-1 text-sm">مسئول تقویم<select aria-label="مسئول تقویم رزرو" value={settings.assignedUserId || ''} onChange={(event) => update('assignedUserId', event.target.value)} className="rounded border p-2"><option value="">کاربر فعلی</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
      <label className="grid gap-1 text-sm">مدت هر نوبت (دقیقه)<input aria-label="مدت هر نوبت" type="number" min="5" max="480" value={settings.durationMinutes} onChange={(event) => update('durationMinutes', Number(event.target.value))} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">شروع ساعت کاری<input aria-label="شروع ساعت کاری رزرو" type="time" value={settings.startTime} onChange={(event) => update('startTime', event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">پایان ساعت کاری<input aria-label="پایان ساعت کاری رزرو" type="time" value={settings.endTime} onChange={(event) => update('endTime', event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">بافر قبل (دقیقه)<input aria-label="بافر عمومی قبل رزرو" type="number" min="0" max="480" value={settings.bufferBeforeMinutes} onChange={(event) => update('bufferBeforeMinutes', Number(event.target.value))} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">بافر بعد (دقیقه)<input aria-label="بافر عمومی بعد رزرو" type="number" min="0" max="480" value={settings.bufferAfterMinutes} onChange={(event) => update('bufferAfterMinutes', Number(event.target.value))} className="rounded border p-2" /></label>
      <button type="button" onClick={() => void save()} className="rounded bg-emerald-600 px-3 py-2 text-sm font-semibold text-white">ذخیره تنظیمات رزرو</button>
      {settings.publicUrl && <p className="text-sm sm:col-span-2">پیوند عمومی: <a href={settings.publicUrl} className="text-emerald-700 underline">{settings.publicUrl}</a></p>}
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
  </section>;
};
