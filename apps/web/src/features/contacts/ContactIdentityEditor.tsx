import React, { useState } from 'react';
import { apiClient } from '../../lib/api-client';
import { Contact } from '../../types/espocrm';

const maritalOptions = [
  { value: 'Single', label: 'مجرد' },
  { value: 'Married', label: 'متاهل' },
  { value: 'Divorced', label: 'مطلقه' },
  { value: 'Widowed', label: 'بیوه' },
];

const educationOptions = [
  { value: '', label: 'انتخاب کنید' },
  { value: 'Diploma', label: 'دیپلم' },
  { value: 'Associate', label: 'کاردانی' },
  { value: 'Bachelor', label: 'کارشناسی' },
  { value: 'Master', label: 'کارشناسی ارشد' },
  { value: 'Doctorate', label: 'دکتری' },
  { value: 'Other', label: 'سایر' },
];

export const ContactIdentityEditor: React.FC<{ contactId: string; initial: Contact }> = ({ contactId, initial }) => {
  const [maritalStatus, setMaritalStatus] = useState(initial.maritalStatus || 'Single');
  const [education, setEducation] = useState(initial.education || '');
  const [address, setAddress] = useState(initial.addressStreet || '');
  const [birthDate, setBirthDate] = useState(initial.birthDate || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const save = async () => {
    setSaving(true);
    setMessage('');
    try {
      await apiClient.put(`/Contact/${encodeURIComponent(contactId)}`, {
        maritalStatus,
        education: education || undefined,
        addressStreet: address,
        birthDate: birthDate || undefined,
      });
      setMessage('مشخصات ذخیره شد.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'ذخیره مشخصات ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-label="مشخصات هویتی" className="space-y-3 rounded-xl border p-4">
      <h2 className="font-bold">مشخصات هویتی</h2>
      <label className="block space-y-1 text-xs">وضعیت تاهل
        <select aria-label="وضعیت تاهل" value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value)} className="w-full rounded border p-2">
          {maritalOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="block space-y-1 text-xs">تحصیلات
        <select aria-label="تحصیلات" value={education} onChange={(e) => setEducation(e.target.value)} className="w-full rounded border p-2">
          {educationOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="block space-y-1 text-xs">آدرس
        <input aria-label="آدرس" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="خیابان، شهر…" className="w-full rounded border p-2" />
      </label>
      <label className="block space-y-1 text-xs">تاریخ تولد
        <input aria-label="تاریخ تولد" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className="w-full rounded border p-2" />
      </label>
      {message && <p role="status" className="text-xs text-slate-600">{message}</p>}
      <button type="button" onClick={() => void save()} disabled={saving} className="rounded bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">ذخیره مشخصات</button>
    </section>
  );
};
