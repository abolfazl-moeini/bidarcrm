import React, { useEffect, useState } from 'react';
import { apiClient } from '../lib/api-client';
import { EspoListResponse } from '../types/espocrm';

type Reservation = { id: string; name: string; startAt: string; endAt: string; status: string; contactName?: string; contactPhone?: string; assignedUserName?: string };
type User = { id: string; name: string };

export const ReservationsPage: React.FC = () => {
  const [rows, setRows] = useState<Reservation[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');
  const [bufferBeforeMinutes, setBufferBeforeMinutes] = useState(0);
  const [bufferAfterMinutes, setBufferAfterMinutes] = useState(0);
  const [availabilityDate, setAvailabilityDate] = useState('');
  const [dayStart, setDayStart] = useState('09:00');
  const [dayEnd, setDayEnd] = useState('17:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [message, setMessage] = useState('');

  const load = () => apiClient.get<EspoListResponse<Reservation>>('/BidarReservationCalendar?maxSize=200&orderBy=startAt&order=asc')
    .then((result) => setRows(result.list || []))
    .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'دریافت رزروها ناموفق بود.'));
  useEffect(() => {
    void load();
    apiClient.get<EspoListResponse<User>>('/User?maxSize=200&where[0][type]=equals&where[0][attribute]=isActive&where[0][value]=true')
      .then((result) => setUsers(result.list || [])).catch(() => undefined);
  }, []);

  const findSlots = async () => {
    if (!availabilityDate) { setMessage('تاریخ تقویم را انتخاب کنید.'); return; }
    const params = new URLSearchParams({ date: availabilityDate, startTime: dayStart, endTime: dayEnd, durationMinutes: String(durationMinutes), bufferBeforeMinutes: String(bufferBeforeMinutes), bufferAfterMinutes: String(bufferAfterMinutes) });
    if (assignedUserId) params.set('assignedUserId', assignedUserId);
    try {
      const result = await apiClient.get<{ list: string[] }>(`/BidarReservationCalendar/availableSlots?${params.toString()}`);
      setAvailableSlots(result.list || []);
      setMessage(result.list?.length ? 'زمان‌های آزاد به‌روز شدند.' : 'برای این بازه زمان آزادی نیست.');
    } catch (error) { setAvailableSlots([]); setMessage(error instanceof Error ? error.message : 'دریافت زمان‌های آزاد ناموفق بود.'); }
  };

  const selectSlot = (slot: string) => {
    setStartAt(slot.replace(' ', 'T'));
    const end = new Date(`${slot.replace(' ', 'T')}:00`);
    end.setMinutes(end.getMinutes() + durationMinutes);
    setEndAt(`${slot.slice(0, 10)}T${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`);
  };

  const create = async () => {
    if (!name.trim() || !startAt || !endAt || new Date(endAt) <= new Date(startAt)) { setMessage('عنوان و بازهٔ زمانی معتبر را وارد کنید.'); return; }
    try {
      await apiClient.post('/BidarReservationCalendar', { name: name.trim(), startAt: `${startAt.replace('T', ' ')}:00`, endAt: `${endAt.replace('T', ' ')}:00`, contactName: contactName.trim(), contactPhone: contactPhone.trim(), assignedUserId: assignedUserId || undefined, bufferBeforeMinutes, bufferAfterMinutes });
      setName(''); setContactName(''); setContactPhone(''); setMessage('رزرو ثبت شد.'); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'ثبت رزرو ناموفق بود.'); }
  };

  return <main className="space-y-4 p-4" dir="rtl">
    <header><h1 className="text-xl font-bold">رزرو و نوبت‌دهی</h1><p className="text-sm text-slate-500">زمان‌های اشغال‌شده و بافر زمانی برای هر مسئول بررسی می‌شود.</p></header>
    <section className="grid gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-3" aria-label="بازه‌های آزاد تقویم">
      <label className="grid gap-1 text-sm">تاریخ تقویم<input aria-label="تاریخ تقویم رزرو" type="date" value={availabilityDate} onChange={(event) => setAvailabilityDate(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">شروع بازه آزاد<input aria-label="شروع بازه آزاد" type="time" value={dayStart} onChange={(event) => setDayStart(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">پایان بازه آزاد<input aria-label="پایان بازه آزاد" type="time" value={dayEnd} onChange={(event) => setDayEnd(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">مدت جلسه (دقیقه)<input aria-label="مدت جلسه" type="number" min="5" max="480" value={durationMinutes} onChange={(event) => setDurationMinutes(Math.max(5, Math.min(480, Number(event.target.value))))} className="rounded border p-2" /></label>
      <button type="button" onClick={() => void findSlots()} className="rounded border px-3 py-2 text-sm">نمایش زمان‌های آزاد</button>
      {availableSlots.length > 0 && <div className="flex flex-wrap gap-2" aria-label="زمان‌های آزاد">{availableSlots.map((slot) => <button key={slot} type="button" onClick={() => selectSlot(slot)} className="rounded-full border px-3 py-1 text-sm">{slot.slice(11)}</button>)}</div>}
    </section>
    <section className="grid gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-3">
      <label className="grid gap-1 text-sm">عنوان رزرو<input aria-label="عنوان رزرو" value={name} onChange={(event) => setName(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">نام مراجعه‌کننده<input aria-label="نام مراجعه‌کننده" value={contactName} onChange={(event) => setContactName(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">شماره تماس<input aria-label="شماره تماس رزرو" value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">شروع<input aria-label="شروع رزرو" type="datetime-local" value={startAt} onChange={(event) => setStartAt(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">پایان<input aria-label="پایان رزرو" type="datetime-local" value={endAt} onChange={(event) => setEndAt(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">بافر قبل از رزرو (دقیقه)<input aria-label="بافر قبل از رزرو" type="number" min="0" max="480" value={bufferBeforeMinutes} onChange={(event) => setBufferBeforeMinutes(Math.max(0, Math.min(480, Number(event.target.value))))} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">بافر بعد از رزرو (دقیقه)<input aria-label="بافر بعد از رزرو" type="number" min="0" max="480" value={bufferAfterMinutes} onChange={(event) => setBufferAfterMinutes(Math.max(0, Math.min(480, Number(event.target.value))))} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">مسئول رزرو<select aria-label="مسئول رزرو" value={assignedUserId} onChange={(event) => setAssignedUserId(event.target.value)} className="rounded border p-2"><option value="">من</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
      <button type="button" onClick={() => void create()} className="rounded bg-emerald-600 px-3 py-2 text-sm font-semibold text-white">ثبت رزرو</button>{message && <p role="status" className="self-center text-sm">{message}</p>}
    </section>
    <section className="overflow-x-auto rounded-xl border bg-white dark:bg-slate-900"><table className="w-full text-right text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="p-3">رزرو</th><th className="p-3">مراجعه‌کننده</th><th className="p-3">شروع</th><th className="p-3">پایان</th><th className="p-3">مسئول</th><th className="p-3">وضعیت</th></tr></thead><tbody className="divide-y">{rows.map((row) => <tr key={row.id}><td className="p-3">{row.name}</td><td className="p-3">{row.contactName || '—'}</td><td className="p-3">{row.startAt}</td><td className="p-3">{row.endAt}</td><td className="p-3">{row.assignedUserName || '—'}</td><td className="p-3">{row.status}</td></tr>)}</tbody></table>{rows.length === 0 && <p className="p-6 text-center text-sm text-slate-500">رزروی ثبت نشده است.</p>}</section>
  </main>;
};
