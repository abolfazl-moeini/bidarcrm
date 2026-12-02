import React, { useEffect, useState } from 'react';
import { apiClient } from '../lib/api-client';

type SlotResponse = { list: string[]; durationMinutes: number; contact?: { id: string; name: string; phone: string } | null };
export const PublicReservationPage: React.FC<{ token: string; contactToken?: string }> = ({ token, contactToken }) => {
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<string[]>([]);
  const [selected, setSelected] = useState('');
  const [duration, setDuration] = useState(60);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    if (!date) return () => { active = false; };
    const params = new URLSearchParams({ date });
    if (contactToken) params.set('contactToken', contactToken);
    apiClient.get<SlotResponse>(`/BidarReservationPublic/${token}/slots?${params}`).then((result) => {
      if (active) { setSlots(result.list || []); setDuration(result.durationMinutes); if (result.contact) { setName(result.contact.name); setPhone(result.contact.phone); } setSelected(''); setMessage(''); }
    }).catch((error: unknown) => { if (active) { setSlots([]); setMessage(error instanceof Error ? error.message : 'زمان‌های آزاد دریافت نشد.'); } });
    return () => { active = false; };
  }, [date, token, contactToken]);
  const submit = async () => {
    if (!date || !selected || !name.trim() || (!contactToken && !/^09\d{9}$/.test(phone)) || !phone.trim()) { setMessage('نام، شماره همراه معتبر و زمان رزرو را وارد کنید.'); return; }
    try {
      const result = await apiClient.post<{ message: string }>(`/BidarReservationPublic/${token}/book`, { date, startAt: `${date} ${selected}:00`, name: name.trim(), phone, ...(contactToken ? { contactToken } : {}) });
      setMessage(result.message || 'درخواست رزرو ثبت شد.'); setSlots([]); setSelected('');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'ثبت رزرو ناموفق بود.'); }
  };
  return <main className="mx-auto max-w-xl space-y-5 p-5" dir="rtl">
    <header><h1 className="text-2xl font-bold">رزرو نوبت</h1><p className="text-sm text-slate-500">یک زمان آزاد انتخاب کنید و مشخصات خود را وارد کنید.</p></header>
    <section className="space-y-4 rounded-xl border bg-white p-5 dark:bg-slate-900">
      <label className="grid gap-1 text-sm">تاریخ رزرو<input aria-label="تاریخ رزرو عمومی" type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setDate(event.target.value)} className="rounded border p-2" /></label>
      {date && <fieldset className="space-y-2"><legend className="text-sm font-medium">زمان‌های آزاد ({duration} دقیقه)</legend><div className="flex flex-wrap gap-2">{slots.map((slot) => <button key={slot} type="button" aria-pressed={selected === slot.slice(11)} onClick={() => setSelected(slot.slice(11))} className={`rounded-full border px-3 py-1.5 text-sm ${selected === slot.slice(11) ? 'border-emerald-600 bg-emerald-50' : ''}`}>{slot.slice(11)}</button>)}</div>{slots.length === 0 && !message && <p className="text-sm text-slate-500">برای این روز زمان آزادی وجود ندارد.</p>}</fieldset>}
      <label className="grid gap-1 text-sm">نام و نام خانوادگی<input aria-label="نام رزروکننده" readOnly={Boolean(contactToken)} value={name} onChange={(event) => setName(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">شماره همراه<input aria-label="همراه رزروکننده" inputMode="numeric" readOnly={Boolean(contactToken)} value={phone} onChange={(event) => setPhone(event.target.value)} className="rounded border p-2" /></label>
      <button type="button" onClick={() => void submit()} className="w-full rounded bg-emerald-600 px-4 py-2 font-semibold text-white">ثبت درخواست رزرو</button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </section>
  </main>;
};
