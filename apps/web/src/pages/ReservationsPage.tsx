import React, { useEffect, useState } from 'react';
import { apiClient } from '../lib/api-client';
import { EspoListResponse } from '../types/espocrm';
import { FormInput, FormSelect } from '../components/common/forms';
import { formatJalaliDateTime } from '../lib/jalali';

type Reservation = { id: string; name: string; startAt: string; endAt: string; status: string; contactName?: string; contactPhone?: string; assignedUserName?: string };
type User = { id: string; name: string };

const inputWrap = 'grid gap-1 text-sm text-slate-700 dark:text-slate-300';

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
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [step, setStep] = useState<1 | 2>(1);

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
    setStep(2);
  };

  const create = async () => {
    if (!name.trim() || !startAt || !endAt || new Date(endAt) <= new Date(startAt)) { setMessage('عنوان و بازهٔ زمانی معتبر را وارد کنید.'); return; }
    try {
      await apiClient.post('/BidarReservationCalendar', { name: name.trim(), startAt: `${startAt.replace('T', ' ')}:00`, endAt: `${endAt.replace('T', ' ')}:00`, contactName: contactName.trim(), contactPhone: contactPhone.trim(), assignedUserId: assignedUserId || undefined, bufferBeforeMinutes, bufferAfterMinutes });
      setName(''); setContactName(''); setContactPhone(''); setMessage('رزرو ثبت شد.'); setStep(1); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'ثبت رزرو ناموفق بود.'); }
  };

  return <main className="space-y-4 p-4" dir="rtl">
    <header><h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">رزرو و نوبت‌دهی</h1><p className="text-sm text-slate-500 dark:text-slate-400">گام ۱: انتخاب زمان آزاد — گام ۲: ثبت مشخصات مراجعه‌کننده.</p></header>
    <section className="grid gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-4 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-3" aria-label="گام ۱ — انتخاب زمان آزاد">
      <label className={inputWrap}>تاریخ تقویم<FormInput aria-label="تاریخ تقویم رزرو" type="date" value={availabilityDate} onChange={(event) => setAvailabilityDate(event.target.value)} /></label>
      <label className={inputWrap}>شروع بازه آزاد<FormInput aria-label="شروع بازه آزاد" type="time" value={dayStart} onChange={(event) => setDayStart(event.target.value)} /></label>
      <label className={inputWrap}>پایان بازه آزاد<FormInput aria-label="پایان بازه آزاد" type="time" value={dayEnd} onChange={(event) => setDayEnd(event.target.value)} /></label>
      <label className={inputWrap}>مدت جلسه (دقیقه)<FormInput aria-label="مدت جلسه" type="number" min={5} max={480} value={durationMinutes} onChange={(event) => setDurationMinutes(Math.max(5, Math.min(480, Number(event.target.value))))} /></label>
      <label className={inputWrap}>مسئول رزرو<FormSelect aria-label="مسئول رزرو" value={assignedUserId} onChange={(event) => setAssignedUserId(event.target.value)}><option value="">من</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</FormSelect></label>
      <div className="flex items-end"><button type="button" onClick={() => void findSlots()} className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-sm text-slate-700 dark:text-slate-200">نمایش زمان‌های آزاد</button></div>
      {availableSlots.length > 0 && <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3" aria-label="زمان‌های آزاد">{availableSlots.map((slot) => <button key={slot} type="button" aria-pressed={startAt === slot.replace(' ', 'T')} onClick={() => selectSlot(slot)} className={`rounded-full border px-3 py-1.5 text-sm transition ${startAt === slot.replace(' ', 'T') ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}>{slot.slice(11)}</button>)}</div>}
      <div className="sm:col-span-2 lg:col-span-3" data-testid="reservation-advanced">
        <button type="button" aria-expanded={showAdvanced} onClick={() => setShowAdvanced((v) => !v)} className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">تنظیمات پیشرفته زمان‌بندی {showAdvanced ? '▲' : '▼'}</button>
        {showAdvanced && <div className="mt-2 grid gap-3 sm:grid-cols-2"><label className={inputWrap}>بافر قبل از رزرو (دقیقه)<FormInput aria-label="بافر قبل از رزرو" type="number" min={0} max={480} value={bufferBeforeMinutes} onChange={(event) => setBufferBeforeMinutes(Math.max(0, Math.min(480, Number(event.target.value))))} /></label><label className={inputWrap}>بافر بعد از رزرو (دقیقه)<FormInput aria-label="بافر بعد از رزرو" type="number" min={0} max={480} value={bufferAfterMinutes} onChange={(event) => setBufferAfterMinutes(Math.max(0, Math.min(480, Number(event.target.value))))} /></label></div>}
      </div>
    </section>
    <section className="grid gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-4 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-3" aria-label="گام ۲ — ثبت مشخصات مراجعه‌کننده">
      <label className={inputWrap}>عنوان رزرو<FormInput aria-label="عنوان رزرو" value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className={inputWrap}>نام مراجعه‌کننده<FormInput aria-label="نام مراجعه‌کننده" value={contactName} onChange={(event) => setContactName(event.target.value)} /></label>
      <label className={inputWrap}>شماره تماس<FormInput aria-label="شماره تماس رزرو" value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} /></label>
      <label className={inputWrap}>شروع<FormInput aria-label="شروع رزرو" type="datetime-local" value={startAt} onChange={(event) => setStartAt(event.target.value)} /></label>
      <label className={inputWrap}>پایان<FormInput aria-label="پایان رزرو" type="datetime-local" value={endAt} onChange={(event) => setEndAt(event.target.value)} /></label>
      <div className="col-span-full flex items-center justify-end gap-3 pt-2">
        <button type="button" onClick={() => setStep(1)} className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-sm text-slate-700 dark:text-slate-200">بازگشت به انتخاب زمان</button>
        <button type="button" onClick={() => void create()} className="h-10 shrink-0 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-500">ثبت رزرو</button>
        {message && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{message}</p>}
      </div>
      {step === 2 && startAt && <p className="col-span-full text-xs text-slate-500">زمان انتخاب‌شده: {formatJalaliDateTime(startAt.replace('T', ' '))}</p>}
    </section>
    <section className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"><table className="w-full text-right text-sm"><thead><tr className="border-b text-xs text-slate-500 dark:text-slate-400"><th className="p-3">رزرو</th><th className="p-3">مراجعه‌کننده</th><th className="p-3">شروع</th><th className="p-3">پایان</th><th className="p-3">مسئول</th><th className="p-3">وضعیت</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-slate-800">{rows.map((row) => <tr key={row.id}><td className="p-3 text-slate-900 dark:text-slate-100">{row.name}</td><td className="p-3">{row.contactName || '—'}</td><td className="p-3">{formatJalaliDateTime(row.startAt)}</td><td className="p-3">{formatJalaliDateTime(row.endAt)}</td><td className="p-3">{row.assignedUserName || '—'}</td><td className="p-3">{row.status}</td></tr>)}</tbody></table>{rows.length === 0 && <p className="p-6 text-center text-sm text-slate-500">هنوز رزروی ثبت نشده است — از گام ۱ یک زمان آزاد انتخاب کنید.</p>}</section>
  </main>;
};
