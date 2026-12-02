import React, { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../../lib/api-client';
import { toPersianDigits } from '../../lib/iran-format';
import { applyValueMap, previewCsv, validateImportRow, type CsvPreview } from '../import/csv-import';

const ENTITY_FIELDS: Record<string, { key: string; label: string }[]> = {
  Contact: [{ key: 'firstName', label: 'نام' }, { key: 'lastName', label: 'نام خانوادگی' }, { key: 'phoneNumber', label: 'شماره تلفن' }, { key: 'emailAddress', label: 'ایمیل' }, { key: 'title', label: 'سمت' }],
  Account: [{ key: 'name', label: 'نام شرکت' }, { key: 'phoneNumber', label: 'شماره تلفن' }, { key: 'emailAddress', label: 'ایمیل' }, { key: 'website', label: 'وب‌سایت' }, { key: 'industry', label: 'صنعت' }],
  Opportunity: [{ key: 'name', label: 'نام معامله' }, { key: 'amount', label: 'مبلغ' }, { key: 'stage', label: 'مرحله' }, { key: 'closeDate', label: 'تاریخ بستن' }, { key: 'description', label: 'شرح' }],
  BidarCareCard: [{ key: 'name', label: 'عنوان کارت' }, { key: 'cardType', label: 'نوع کارت' }, { key: 'status', label: 'وضعیت' }, { key: 'priority', label: 'اولویت' }, { key: 'description', label: 'شرح' }],
  BidarProduct: [{ key: 'name', label: 'نام محصول' }, { key: 'sku', label: 'کد محصول' }, { key: 'unitPrice', label: 'قیمت واحد' }, { key: 'category', label: 'دسته‌بندی' }],
  Task: [{ key: 'name', label: 'موضوع فعالیت' }, { key: 'status', label: 'وضعیت' }, { key: 'priority', label: 'اولویت' }, { key: 'dateEnd', label: 'مهلت' }],
  Note: [{ key: 'post', label: 'متن یادداشت' }, { key: 'parentType', label: 'نوع والد' }, { key: 'parentId', label: 'شناسه والد' }],
};
const HEADER_ALIASES: Record<string, string[]> = {
  firstName: ['firstname', 'نام', 'نام کوچک'], lastName: ['lastname', 'نام خانوادگی'],
  name: ['name', 'نام', 'عنوان', 'نام معامله', 'نام شرکت', 'نام محصول', 'عنوان کارت', 'موضوع'],
  phoneNumber: ['phone', 'phonenumber', 'تلفن', 'تلفن همراه', 'موبایل', 'شماره', 'شماره تلفن'],
  emailAddress: ['email', 'emailaddress', 'ایمیل'], stage: ['stage', 'مرحله'], amount: ['amount', 'مبلغ'],
  closeDate: ['closedate', 'تاریخ بستن'], description: ['description', 'شرح'],
  status: ['status', 'وضعیت'], priority: ['priority', 'اولویت'], cardType: ['cardtype', 'نوع کارت'],
  sku: ['sku', 'کد محصول'], unitPrice: ['unitprice', 'قیمت واحد'], category: ['category', 'دسته‌بندی'],
  post: ['post', 'متن یادداشت', 'یادداشت'], title: ['title', 'سمت'], website: ['website', 'وب‌سایت'], industry: ['industry', 'صنعت'],
  dateEnd: ['dateend', 'مهلت'], parentType: ['parenttype', 'نوع والد'], parentId: ['parentid', 'شناسه والد'],
};
const ENTITY_HEADER_ALIASES: Record<string, Record<string, string[]>> = {
  Account: { name: ['نام شرکت', 'نام سازمان', 'شرکت', 'account name'] },
  Opportunity: { name: ['نام معامله', 'نام فرصت', 'deal name', 'opportunity name'] },
  BidarCareCard: { name: ['عنوان کارت', 'نام کارت', 'care card'] },
  BidarProduct: { name: ['نام محصول', 'product name'] },
  Task: { name: ['موضوع فعالیت', 'موضوع', 'task subject'] },
};
const guessHeader = (fieldKey: string, headers: string[], entity?: string) => {
  const aliases = ENTITY_HEADER_ALIASES[entity || '']?.[fieldKey] || HEADER_ALIASES[fieldKey] || [fieldKey.toLowerCase()];
  const normalize = (value: string) => value.toLocaleLowerCase().replace(/[\s_-]/g, '');
  return headers.find((header) => aliases.some((alias) => normalize(alias) === normalize(header))) || '';
};
const FIELD_LABELS: Record<string, string> = Object.fromEntries(Object.values(ENTITY_FIELDS).flat().map((field) => [field.key, field.label]));

type ImportResult = { created: number; merged: number; ids: string[]; logId: string; errors: { row: number; message: string }[] };
type ImportLog = { id: string; name: string; entityType: string; status: string; totalRows: number; createdCount: number; mergedCount: number; errorDetails?: string; createdAt?: string };
type ImportData = Record<string, string>;
type ImportRow = ImportData | Record<string, ImportData>;
type WorkbookSheet = { name: string; rowCount: number };
type WorkbookPreview = { sheets: WorkbookSheet[]; selectedSheetIndex: number; rows: string[][] };

export const ImportWizard: React.FC = () => {
  const [fileText, setFileText] = useState('');
  const [fileName, setFileName] = useState('');
  const [workbookFile, setWorkbookFile] = useState<File | null>(null);
  const [workbookSheets, setWorkbookSheets] = useState<WorkbookSheet[]>([]);
  const [selectedSheetIndex, setSelectedSheetIndex] = useState(0);
  const [hasHeader, setHasHeader] = useState(true);
  const [entityTypes, setEntityTypes] = useState<string[]>(['Contact']);
  const [step, setStep] = useState(1);
  const [started, setStarted] = useState(false);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [valueMaps, setValueMaps] = useState<Record<string, Record<string, string>>>({});
  const [duplicateStrategy, setDuplicateStrategy] = useState<'merge' | 'duplicate'>('merge');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [history, setHistory] = useState<ImportLog[]>([]);

  const loadHistory = async () => {
    try {
      const response = await apiClient.get<{ list: ImportLog[] }>('/BidarImportLog?maxSize=50&orderBy=createdAt&order=desc');
      setHistory(response.list || []);
    } catch { setHistory([]); }
  };
  useEffect(() => { void loadHistory(); }, []);

  const preview: CsvPreview = useMemo(() => {
    if (!fileText) return { headers: [], rows: [], valuesByColumn: [] };
    try { return previewCsv(fileText, hasHeader); } catch { return { headers: [], rows: [], valuesByColumn: [] }; }
  }, [fileText, hasHeader]);
  const fields = entityTypes.flatMap((entity) => (ENTITY_FIELDS[entity] || []).map((field) => ({ ...field, entity, mapKey: `${entity}.${field.key}` })));
  const mappedRows = useMemo<ImportRow[]>(() => preview.rows.map((sourceRow) => {
    const dataByEntity = Object.fromEntries(entityTypes.map((entity) => [entity, Object.fromEntries(
      (ENTITY_FIELDS[entity] || []).filter((field) => mapping[`${entity}.${field.key}`]).map((field) => {
        const mapKey = `${entity}.${field.key}`;
        const column = preview.headers.indexOf(mapping[mapKey]!);
        return [field.key, applyValueMap(sourceRow[column] || '', valueMaps[mapKey])];
      })
    )]));
    return (entityTypes.length === 1 ? dataByEntity[entityTypes[0]!] : dataByEntity) as ImportRow;
  }), [entityTypes, mapping, preview, valueMaps]);
  const rowErrors = mappedRows.map((row) => entityTypes.map((entity) => {
    const data: ImportData = entityTypes.length === 1 ? row as ImportData : (row as Record<string, ImportData>)[entity] || {};
    const validation = validateImportRow({
      name: String(entity === 'Contact' ? data.lastName || data.name : entity === 'Note' ? data.post : data.name || '').trim(),
      phoneNumber: String(data.phoneNumber || ''),
    });
    if (!validation && entity === 'Contact' && !String(data.phoneNumber || '').trim()) return 'شماره تلفن الزامی است.';
    return validation;
  }).filter(Boolean).join('؛ '));
  const requiredMappings = entityTypes.flatMap((entity) => {
    const keys = entity === 'Contact' ? ['lastName', 'phoneNumber'] : entity === 'Note' ? ['post'] : ['name'];
    return keys.filter((key) => !mapping[`${entity}.${key}`]).map((key) => `${entity}: ${FIELD_LABELS[key] || key}`);
  });

  const onFile = async (file?: File) => {
    if (!file) return;
    setError(''); setResult(null); setStep(1); setFileName(file.name);
    if (file.name.toLowerCase().endsWith('.xlsx')) {
      setFileText(''); setWorkbookSheets([]); setWorkbookFile(file); setSelectedSheetIndex(0);
      await loadWorkbookSheet(file, 0);
      return;
    }
    setWorkbookFile(null); setWorkbookSheets([]);
    if (!file.name.toLowerCase().endsWith('.csv')) { setFileText(''); setError('فقط فایل CSV یا Excel با پسوند xlsx پذیرفته می‌شود.'); return; }
    try { setFileText(await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result || '')); reader.onerror = () => reject(reader.error); reader.readAsText(file); })); }
    catch { setError('خواندن فایل ناموفق بود.'); }
  };

  const loadWorkbookSheet = async (file: File, index: number) => {
    setBusy(true); setError('');
    try {
      const form = new FormData(); form.append('file', file); form.append('sheetIndex', String(index));
      const response = await apiClient.post<WorkbookPreview>('/BidarImport/preview', form);
      setWorkbookSheets(response.sheets || []); setSelectedSheetIndex(response.selectedSheetIndex || 0);
      setFileText((response.rows || []).map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n'));
    } catch (cause) { setFileText(''); setError(cause instanceof Error ? cause.message : 'خواندن فایل Excel ناموفق بود.'); }
    finally { setBusy(false); }
  };

  const submitImport = async () => {
    setBusy(true); setError('');
    try {
      const requestBody = entityTypes.length === 1
        ? { entityType: entityTypes[0], rows: mappedRows, duplicateStrategy }
        : { entityTypes, rows: mappedRows, duplicateStrategy };
      const response = await apiClient.post<ImportResult>('/BidarImport', requestBody);
      setResult(response); setStep(3); await loadHistory();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'اجرای ایمپورت ناموفق بود.'); }
    finally { setBusy(false); }
  };

  return <section className="space-y-4" dir="rtl">
    <header><h2 className="text-lg font-bold">ایمپورت گروهی</h2><p className="text-sm text-slate-500">بارگذاری CSV، نگاشت ستون‌ها و بررسی ردیف‌ها پیش از ثبت</p></header>
    {!started && <button type="button" onClick={() => setStarted(true)} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">شروع ایمپورت</button>}
    {started && <>
    <nav aria-label="مراحل ایمپورت" className="flex gap-2 text-sm">{['بارگذاری', 'نگاشت و بررسی', 'ثبت'].map((label, index) => <span key={label} aria-current={step === index + 1 ? 'step' : undefined} className={`rounded-full px-3 py-1 ${step === index + 1 ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'}`}>{index + 1}. {label}</span>)}</nav>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {step === 1 && <div className="space-y-4 rounded-xl border bg-white p-4 dark:bg-slate-900">
      <label className="block space-y-2 text-sm">فایل اکسل یا CSV<input aria-label="انتخاب فایل اکسل یا CSV" type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => void onFile(event.target.files?.[0])} className="block w-full rounded-lg border p-2" /></label>
      {fileName && <p className="text-sm">فایل: {fileName} — {toPersianDigits(preview.rows.length)} ردیف</p>}
      {workbookSheets.length > 1 && <label className="block space-y-1 text-sm">انتخاب شیت<select aria-label="انتخاب شیت" value={selectedSheetIndex} onChange={(event) => { const index = Number(event.target.value); setSelectedSheetIndex(index); if (workbookFile) void loadWorkbookSheet(workbookFile, index); }} className="block rounded border p-2">{workbookSheets.map((sheet, index) => <option key={`${sheet.name}-${index}`} value={index}>{sheet.name} — {toPersianDigits(sheet.rowCount)} ردیف</option>)}</select></label>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={hasHeader} onChange={(event) => setHasHeader(event.target.checked)} />ردیف اول عنوان ستون‌ها است</label>
      {!!preview.headers.length && <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{preview.headers.map((header, i) => <th key={i} className="border p-2">{header}</th>)}</tr></thead><tbody>{preview.rows.slice(0, 5).map((row, i) => <tr key={i}>{preview.headers.map((_, j) => <td key={j} className="border p-2">{row[j]}</td>)}</tr>)}</tbody></table></div>}
      <button type="button" disabled={!preview.rows.length} onClick={() => { setMapping(Object.fromEntries(fields.map((field) => [field.mapKey, guessHeader(field.key, preview.headers, field.entity)]))); setStep(2); }} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white disabled:opacity-50">ادامه به نگاشت</button>
    </div>}
    {step === 2 && <div className="space-y-4 rounded-xl border bg-white p-4 dark:bg-slate-900">
      {requiredMappings.length > 0 && <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">نگاشت فیلدهای الزامی را کامل کنید: {requiredMappings.join('، ')}</p>}
      <div className="grid gap-3 sm:grid-cols-2"><fieldset className="space-y-2 text-sm"><legend>نوع داده (چند انتخابی)</legend><div className="flex flex-wrap gap-2">{Object.keys(ENTITY_FIELDS).map((entity) => <label key={entity} className="flex items-center gap-1 rounded border px-2 py-1"><input type="checkbox" aria-label={`نوع داده ${entity}`} checked={entityTypes.includes(entity)} onChange={(event) => { const next = event.target.checked ? [...entityTypes, entity] : entityTypes.filter((item) => item !== entity); if (!next.length) return; setEntityTypes(next); setMapping((current) => Object.fromEntries(next.flatMap((type) => (ENTITY_FIELDS[type] || []).map((field) => [`${type}.${field.key}`, current[`${type}.${field.key}`] || guessHeader(field.key, preview.headers, type)])))); }} />{entity}</label>)}</div></fieldset><label className="space-y-1 text-sm">رفتار موارد تکراری<select aria-label="رفتار موارد تکراری" value={duplicateStrategy} onChange={(event) => setDuplicateStrategy(event.target.value as 'merge' | 'duplicate')} className="block w-full rounded border p-2"><option value="merge">ادغام با مورد موجود</option><option value="duplicate">ثبت به‌عنوان مورد جداگانه</option></select></label></div>
      <div className="grid gap-3 sm:grid-cols-2">{fields.map((field) => {
        const selectedHeader = mapping[field.mapKey] || '';
        const columnIndex = preview.headers.indexOf(selectedHeader);
        const sourceValues = columnIndex >= 0 ? preview.valuesByColumn[columnIndex] || [] : [];
        const label = entityTypes.length === 1 ? field.label : `${field.entity} · ${field.label}`;
        return <div key={field.mapKey} className="space-y-1 text-sm"><label className="block space-y-1">{label}<select aria-label={label} value={selectedHeader} onChange={(event) => setMapping((current) => ({ ...current, [field.mapKey]: event.target.value }))} className="block w-full rounded border p-2"><option value="">بدون نگاشت</option>{preview.headers.map((header, index) => <option key={`${index}:${header}`} value={header}>{header}</option>)}</select></label>{sourceValues.length > 0 && <details className="rounded border p-2"><summary className="cursor-pointer text-xs text-emerald-700">تبدیل مقادیر این ستون</summary><div className="mt-2 space-y-2">{sourceValues.map((source) => <label key={source} className="grid grid-cols-[1fr_1fr] items-center gap-2 text-xs"><span className="truncate">{source}</span><input aria-label={`تبدیل ${label}: ${source}`} value={valueMaps[field.mapKey]?.[source] ?? source} onChange={(event) => setValueMaps((current) => ({ ...current, [field.mapKey]: { ...current[field.mapKey], [source]: event.target.value } }))} className="min-w-0 rounded border px-2 py-1" /></label>)}</div></details>}</div>;
      })}</div>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setStep(1)} className="rounded-lg border px-4 py-2 text-sm">بازگشت</button><button type="button" disabled={requiredMappings.length > 0} onClick={() => setStep(3)} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white disabled:opacity-50">بررسی ردیف‌ها</button></div>
    </div>}
    {step === 3 && <div className="space-y-4 rounded-xl border bg-white p-4 dark:bg-slate-900">
      {result ? <div role="status" className="space-y-2 text-sm text-emerald-700"><p>{toPersianDigits(result.created)} مورد ساخته شد، {toPersianDigits(result.merged)} مورد ادغام شد و {toPersianDigits(result.errors?.length || 0)} ردیف خطا داشت.</p>{result.errors?.length > 0 && <details className="rounded border p-3 text-rose-700"><summary className="cursor-pointer">جزییات خطاها</summary><ul className="mt-2 list-inside list-disc">{result.errors.map((item) => <li key={`${item.row}:${item.message}`}>ردیف {toPersianDigits(item.row)}: {item.message}</li>)}</ul></details>}</div> : <><p className="text-sm">{toPersianDigits(mappedRows.length)} ردیف آمادهٔ ثبت است. ردیف‌های دارای خطای اولیه: {toPersianDigits(rowErrors.filter(Boolean).length)} (ردیف‌های معتبر جداگانه ثبت می‌شوند)</p><div className="max-h-72 overflow-auto"><table className="w-full text-sm"><thead><tr><th className="border p-2">ردیف</th><th className="border p-2">نام / محتوا</th><th className="border p-2">وضعیت</th></tr></thead><tbody>{mappedRows.slice(0, 100).map((row, index) => { const first: ImportData = entityTypes.length === 1 ? row as ImportData : (row as Record<string, ImportData>)[entityTypes[0]!] || {}; return <tr key={index}><td className="border p-2">{toPersianDigits(index + 1)}</td><td className="border p-2">{String(first.name || first.post || `${first.firstName || ''} ${first.lastName || ''}`)}</td><td className="border p-2">{rowErrors[index] || 'آماده'}</td></tr>; })}</tbody></table></div><div className="flex gap-2"><button type="button" onClick={() => setStep(2)} className="rounded-lg border px-4 py-2 text-sm">بازگشت به نگاشت</button><button type="button" disabled={busy || !mappedRows.length} onClick={() => void submitImport()} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? 'در حال ثبت…' : 'شروع ایمپورت'}</button></div></>}
    </div>}
    </>}
    <section className="space-y-3 rounded-xl border bg-white p-4 dark:bg-slate-900"><h3 className="font-semibold">تاریخچه ایمپورت‌ها</h3>{history.length ? <div className="overflow-x-auto"><table className="w-full text-right text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="p-2">زمان</th><th className="p-2">موجودیت</th><th className="p-2">ردیف‌ها</th><th className="p-2">ساخته</th><th className="p-2">ادغام</th><th className="p-2">وضعیت</th><th className="p-2">جزییات</th></tr></thead><tbody className="divide-y">{history.map((item) => <tr key={item.id}><td className="p-2">{item.createdAt || '—'}</td><td className="p-2">{item.entityType}</td><td className="p-2">{toPersianDigits(item.totalRows)}</td><td className="p-2">{toPersianDigits(item.createdCount)}</td><td className="p-2">{toPersianDigits(item.mergedCount)}</td><td className="p-2">{item.status === 'Completed' ? 'انجام‌شده' : item.status === 'Partial' ? 'انجام‌شده با خطا' : 'ناموفق'}</td><td className="p-2">{item.errorDetails ? <details><summary className="cursor-pointer text-emerald-700">جزییات</summary><pre className="max-w-xs whitespace-pre-wrap text-xs">{item.errorDetails}</pre></details> : '—'}</td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">هنوز ایمپورتی ثبت نشده است.</p>}</section>
  </section>;
};
