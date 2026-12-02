import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';

type Template = { id: string; name: string; isActive?: boolean };
type Props = { contactId: string; birthDate?: string | null; templateId?: string | null; lastSentDate?: string | null };

export const ContactBirthdaySmsSettings: React.FC<Props> = ({ contactId, birthDate, templateId, lastSentDate }) => {
  const [date, setDate] = useState((birthDate ?? '').slice(0, 10));
  const [selectedTemplate, setSelectedTemplate] = useState(templateId ?? '');
  const [templates, setTemplates] = useState<Template[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    apiClient.get<{ list: Template[] }>('/BidarSmsTemplate?maxSize=100').then((result) => { if (active) setTemplates((result.list || []).filter((item) => item.isActive !== false)); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  const save = async () => {
    setBusy(true); setMessage('');
    try {
      await apiClient.put(`/Contact/${encodeURIComponent(contactId)}`, { birthDate: date || null, birthdaySmsTemplateId: selectedTemplate || null });
      setMessage('تنظیم تبریک تولد ذخیره شد.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'ذخیره تنظیم تولد ناموفق بود.'); }
    finally { setBusy(false); }
  };
  return <section aria-label="تبریک تولد با پیامک" className="space-y-3 rounded-xl border p-4">
    <h2 className="font-bold">تبریک تولد با پیامک</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-sm">تاریخ تولد<input aria-label="تاریخ تولد پیامکی" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="block w-full rounded border p-2" /></label>
      <label className="space-y-1 text-sm">قالب پیامک تولد<select aria-label="قالب پیامک تولد" value={selectedTemplate} onChange={(event) => setSelectedTemplate(event.target.value)} className="block w-full rounded border p-2"><option value="">بدون پیامک خودکار</option>{templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select></label>
    </div>
    <div className="flex items-center gap-3"><button type="button" disabled={busy} onClick={() => void save()} className="rounded bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">ذخیره تنظیم تولد</button>{lastSentDate && <span className="text-xs text-slate-500">آخرین تبریک: {lastSentDate}</span>}</div>
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
};
