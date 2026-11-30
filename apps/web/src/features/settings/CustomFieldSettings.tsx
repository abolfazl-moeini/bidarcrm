import React, { useEffect, useRef, useState } from 'react';
import { apiClient } from '../../lib/api-client';
import { EspoListResponse } from '../../types/espocrm';

type Field = { id: string; label: string; fieldKey: string; entityType: string; fieldType: string; required?: boolean; isActive?: boolean };
const entities = [{ value: 'Contact', label: 'اشخاص' }, { value: 'Account', label: 'شرکت‌ها' }, { value: 'Opportunity', label: 'معاملات' }, { value: 'BidarCareCard', label: 'کارت‌ها' }, { value: 'BidarProduct', label: 'محصولات' }];

/** Editable custom-field dictionary with per-entity sub-tabs (§10). */
export const CustomFieldSettings: React.FC = () => {
  const [fields, setFields] = useState<Field[]>([]);
  const [entityType, setEntityType] = useState('Contact');
  const [label, setLabel] = useState('');
  const [fieldKey, setFieldKey] = useState('');
  const [fieldType, setFieldType] = useState('varchar');
  const [options, setOptions] = useState('');
  const [required, setRequired] = useState(false);
  const [showInForm, setShowInForm] = useState(true);
  const [showInSidebar, setShowInSidebar] = useState(true);
  const [error, setError] = useState('');
  const labelInputRef = useRef<HTMLInputElement>(null);
  const load = async () => {
    try { const response = await apiClient.get<EspoListResponse<Field>>('/BidarCustomField?maxSize=200'); setFields(response.list || []); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'دریافت فیلدها ناموفق بود'); }
  };
  useEffect(() => { void load(); }, []);
  const submit = async () => {
    if (!label.trim() || !/^[a-z][A-Za-z0-9]{1,39}$/.test(fieldKey)) { setError('عنوان و کلید معتبر فیلد الزامی است. کلید باید با حروف انگلیسی کوچک شروع شود.'); return; }
    if (fieldType === 'enum' && !options.split('\n').some((value) => value.trim())) { setError('برای فیلد انتخابی حداقل یک گزینه وارد کنید.'); return; }
    try {
      setError('');
      await apiClient.post('/BidarCustomField', { entityType, label: label.trim(), fieldKey, fieldType, options: fieldType === 'enum' ? options.split('\n').map((value) => value.trim()).filter(Boolean) : [], required, showInForm, showInSidebar, isActive: true });
      setLabel(''); setFieldKey(''); setOptions('');
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ذخیره فیلد ناموفق بود'); }
  };
  return <section className="space-y-4" dir="rtl">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">مدیریت فیلدهای سفارشی</h2><p className="text-sm text-slate-500">فیلدهای اختصاصی اشخاص، شرکت‌ها، معاملات، کارت‌ها و محصولات را تعریف کنید.</p></div><button type="button" onClick={() => labelInputRef.current?.focus()} className="rounded-lg border px-4 py-2 text-sm">ایجاد فیلد جدید</button></header>
    <div role="tablist" aria-label="موجودیت فیلد" className="flex flex-wrap gap-2 text-xs">{entities.map((entity) => <button key={entity.value} type="button" role="tab" aria-selected={entityType === entity.value} onClick={() => setEntityType(entity.value)} className={`rounded-lg border px-3 py-1.5 ${entityType === entity.value ? 'bg-emerald-600 text-white' : ''}`}>{entity.label}</button>)}</div>
    <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
      <label className="space-y-1 text-sm">عنوان فیلد<input ref={labelInputRef} aria-label="عنوان فیلد" value={label} onChange={(event) => setLabel(event.target.value)} className="w-full rounded border p-2" /></label>
      <label className="space-y-1 text-sm">کلید فیلد<input aria-label="کلید فیلد" value={fieldKey} onChange={(event) => setFieldKey(event.target.value)} dir="ltr" className="w-full rounded border p-2" /></label>
      <label className="space-y-1 text-sm">نوع فیلد<select aria-label="نوع فیلد" value={fieldType} onChange={(event) => setFieldType(event.target.value)} className="w-full rounded border p-2"><option value="varchar">متنی</option><option value="text">چندخطی</option><option value="int">عددی</option><option value="enum">انتخابی</option><option value="date">تاریخ</option><option value="bool">چک‌باکس</option></select></label>
      {fieldType === 'enum' && <label className="space-y-1 text-sm sm:col-span-2">گزینه‌ها (هر گزینه در یک خط)<textarea aria-label="گزینه‌ها" value={options} onChange={(event) => setOptions(event.target.value)} rows={3} className="w-full rounded border p-2" /></label>}
      <label className="flex items-center gap-2 text-sm"><input aria-label="اجباری" type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} />اجباری</label>
      <label className="flex items-center gap-2 text-sm"><input aria-label="نمایش در فرم" type="checkbox" checked={showInForm} onChange={(event) => setShowInForm(event.target.checked)} />نمایش در فرم</label>
      <label className="flex items-center gap-2 text-sm"><input aria-label="نمایش در پرونده" type="checkbox" checked={showInSidebar} onChange={(event) => setShowInSidebar(event.target.checked)} />نمایش در پرونده</label>
      <button type="button" onClick={() => void submit()} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">افزودن فیلد سفارشی</button>
    </div>
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    <ul className="divide-y rounded-xl border">{fields.filter((field) => field.entityType === entityType).map((field) => <li key={field.id} className="flex justify-between p-3 text-sm"><span>{field.label}</span><span className="text-slate-500">{entities.find((entity) => entity.value === field.entityType)?.label || field.entityType} · {field.fieldKey}</span></li>)}</ul>
  </section>;
};
