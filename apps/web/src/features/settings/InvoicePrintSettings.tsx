import { useEffect, useRef, useState } from 'react';
import { apiClient } from '../../lib/api-client';

type PrintSettings = { bordered: boolean; orientation: 'portrait' | 'landscape'; numberPrefix: string; nextNumber: number };
type InvoiceTemplate = { id: string; name: string; documentType: 'Invoice' | 'Proforma'; accentColor: string; fontFamily: string; logoUrl: string; sealUrl: string; columns: string[] };
const defaultSettings: PrintSettings = { bordered: true, orientation: 'portrait', numberPrefix: '', nextNumber: 1 };

export function InvoicePrintSettings() {
  const [settings, setSettings] = useState(defaultSettings);
  const [template, setTemplate] = useState({ name: '', documentType: 'Proforma' as 'Invoice' | 'Proforma', accentColor: '#047857', fontFamily: 'Vazirmatn', logoUrl: '', sealUrl: '', columns: 'name,quantity,unitPrice,total' });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const templateDirtyRef = useRef(false);

  useEffect(() => {
    let active = true;
    void apiClient.get<PrintSettings>('/BidarInvoiceTemplate/printSettings').then((data) => { if (active) setSettings({ ...defaultSettings, ...data }); }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'دریافت تنظیمات چاپ ناموفق بود.'); });
    void apiClient.get<{ list: InvoiceTemplate[] }>('/BidarInvoiceTemplate?maxSize=1&orderBy=name&order=asc').then(({ list }) => { const item = list?.[0]; if (active && item && !templateDirtyRef.current) setTemplate({ name: item.name, documentType: item.documentType || 'Proforma', accentColor: item.accentColor, fontFamily: item.fontFamily, logoUrl: item.logoUrl || '', sealUrl: item.sealUrl || '', columns: item.columns.join(',') }); }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const saveSettings = async () => { try { await apiClient.post('/BidarInvoiceTemplate/printSettings', settings); setSaved(true); setError(''); } catch (cause) { setError(cause instanceof Error ? cause.message : 'ذخیره تنظیمات چاپ ناموفق بود.'); } };
  const updateTemplate = (update: Partial<typeof template>) => { templateDirtyRef.current = true; setTemplate((current) => ({ ...current, ...update })); };
  const saveTemplate = async () => { try { await apiClient.post('/BidarInvoiceTemplate', { ...template, columns: template.columns.split(',').map((column) => column.trim()).filter(Boolean) }); setSaved(true); setError(''); } catch (cause) { setError(cause instanceof Error ? cause.message : 'ذخیره قالب ناموفق بود.'); } };

  return <div className="space-y-6">
    <section className="space-y-4 rounded-xl border p-5"><h2 className="text-lg font-semibold">تنظیمات مالی و چاپ فاکتور</h2>
      <label className="flex items-center gap-2"><input aria-label="نمایش حاشیه فاکتور" type="checkbox" checked={settings.bordered} onChange={(event) => setSettings({ ...settings, bordered: event.target.checked })} />نمایش حاشیه فاکتور</label>
      <label className="block">جهت چاپ<select aria-label="جهت چاپ" value={settings.orientation} onChange={(event) => setSettings({ ...settings, orientation: event.target.value as PrintSettings['orientation'] })} className="ms-2 rounded border p-2"><option value="portrait">عمودی</option><option value="landscape">افقی</option></select></label>
      <label className="block">پیشوند شماره فاکتور<input aria-label="پیشوند شماره فاکتور" value={settings.numberPrefix} onChange={(event) => setSettings({ ...settings, numberPrefix: event.target.value })} className="ms-2 rounded border p-2" /></label>
      <label className="block">شماره بعدی<input aria-label="شماره بعدی" type="number" min="1" value={settings.nextNumber} onChange={(event) => setSettings({ ...settings, nextNumber: Math.max(1, Number(event.target.value)) })} className="ms-2 rounded border p-2" /></label>
      <button type="button" onClick={() => void saveSettings()} className="rounded bg-emerald-700 px-4 py-2 text-white">ذخیره تنظیمات چاپ</button>
    </section>
    <section className="space-y-4 rounded-xl border p-5"><h2 className="text-lg font-semibold">قالب اختصاصی فاکتور</h2>
      <label className="block">نام قالب<input aria-label="نام قالب" value={template.name} onChange={(event) => updateTemplate({ name: event.target.value })} className="ms-2 rounded border p-2" /></label>
      <label className="block">نوع سند<select aria-label="نوع سند قالب" value={template.documentType} onChange={(event) => updateTemplate({ documentType: event.target.value as 'Invoice' | 'Proforma' })} className="ms-2 rounded border p-2"><option value="Proforma">پیش‌فاکتور</option><option value="Invoice">فاکتور</option></select></label>
      <label className="block">رنگ قالب<input aria-label="رنگ قالب" type="color" value={template.accentColor} onChange={(event) => updateTemplate({ accentColor: event.target.value })} className="ms-2 rounded border p-1" /></label>
      <label className="block">فونت<input aria-label="فونت قالب" value={template.fontFamily} onChange={(event) => updateTemplate({ fontFamily: event.target.value })} className="ms-2 rounded border p-2" /></label>
      <label className="block">نشانی لوگو<input aria-label="نشانی لوگو" type="url" value={template.logoUrl} onChange={(event) => updateTemplate({ logoUrl: event.target.value })} className="ms-2 rounded border p-2" /></label>
      <label className="block">نشانی مهر<input aria-label="نشانی مهر" type="url" value={template.sealUrl} onChange={(event) => updateTemplate({ sealUrl: event.target.value })} className="ms-2 rounded border p-2" /></label>
      <label className="block">ستون‌های چاپ<input aria-label="ستون‌های چاپ" value={template.columns} onChange={(event) => updateTemplate({ columns: event.target.value })} className="ms-2 w-full rounded border p-2" /></label>
      <button type="button" onClick={() => void saveTemplate()} className="rounded bg-emerald-700 px-4 py-2 text-white">ذخیره قالب</button>
    </section>
    {saved && <p role="status">تنظیمات فاکتور ذخیره شد.</p>}{error && <p role="alert">{error}</p>}
  </div>;
}
