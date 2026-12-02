import React, { useEffect, useState } from 'react';
import { apiClient } from '../../../lib/api-client';
import { EspoListResponse } from '../../../types/espocrm';

type Definition = { id: string; label: string; fieldKey: string; fieldType: string; options?: string[]; required?: boolean; isActive?: boolean; showInSidebar?: boolean };
type StoredValue = { id: string; fieldKey: string; value?: string | null };

export const CustomFieldValuesEditor: React.FC<{ entityType: string; recordId: string }> = ({ entityType, recordId }) => {
  const [definitions, setDefinitions] = useState<Definition[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let current = true;
    void Promise.all([
      apiClient.get<EspoListResponse<Definition>>(`/BidarCustomField?where[0][type]=equals&where[0][attribute]=entityType&where[0][value]=${encodeURIComponent(entityType)}&maxSize=200`),
      apiClient.get<EspoListResponse<StoredValue>>(`/BidarCustomFieldValue/${encodeURIComponent(entityType)}/${encodeURIComponent(recordId)}`),
    ]).then(([fieldList, valueList]) => {
      if (!current) return;
      const activeFields = (fieldList.list || []).filter((field) => field.isActive !== false && field.showInSidebar !== false);
      const valuesByKey = Object.fromEntries((valueList.list || []).map((value) => [value.fieldKey, value]));
      setDefinitions(activeFields);
      setValues(Object.fromEntries(activeFields.map((field) => [field.fieldKey, valuesByKey[field.fieldKey]?.value || ''])));
    }).catch((cause: unknown) => { if (current) setError(cause instanceof Error ? cause.message : 'دریافت فیلدهای سفارشی ناموفق بود'); });
    return () => { current = false; };
  }, [entityType, recordId]);

  const save = async () => {
    const requiredMissing = definitions.find((field) => field.required && !values[field.fieldKey]?.trim());
    if (requiredMissing) { setError(`مقدار «${requiredMissing.label}» الزامی است.`); return; }
    setSaving(true); setError('');
    try {
      await apiClient.post(`/BidarCustomFieldValue/${encodeURIComponent(entityType)}/${encodeURIComponent(recordId)}/save`, { values });
      setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ذخیره فیلدهای سفارشی ناموفق بود'); }
    finally { setSaving(false); }
  };

  if (!definitions.length) return error ? <p role="alert" className="text-sm text-rose-600">{error}</p> : null;
  return <section className="space-y-3 rounded-xl border p-4" aria-label="فیلدهای سفارشی">
    <h2 className="font-bold">فیلدهای سفارشی</h2>
    <div className="grid gap-3 sm:grid-cols-2">{definitions.map((field) => <label key={field.id} className="space-y-1 text-sm">{field.label}{field.fieldType === 'enum' ? <select aria-label={field.label} value={values[field.fieldKey] || ''} onChange={(event) => setValues((previous) => ({ ...previous, [field.fieldKey]: event.target.value }))} className="w-full rounded border p-2"><option value="">انتخاب کنید</option>{(field.options || []).map((option) => <option key={option} value={option}>{option}</option>)}</select> : field.fieldType === 'bool' ? <input aria-label={field.label} type="checkbox" checked={values[field.fieldKey] === 'true'} onChange={(event) => setValues((previous) => ({ ...previous, [field.fieldKey]: String(event.target.checked) }))} /> : <input aria-label={field.label} type={field.fieldType === 'int' ? 'number' : field.fieldType === 'date' ? 'date' : 'text'} value={values[field.fieldKey] || ''} onChange={(event) => setValues((previous) => ({ ...previous, [field.fieldKey]: event.target.value }))} className="w-full rounded border p-2" />}</label>)}</div>
    <button type="button" onClick={() => void save()} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'در حال ذخیره…' : 'ذخیره فیلدهای سفارشی'}</button>
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
  </section>;
};
