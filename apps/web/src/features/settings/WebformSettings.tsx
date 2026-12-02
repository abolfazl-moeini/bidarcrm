import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';

type Field = { key: string; label: string };
type Webform = { id: string; name: string; status: string; publicToken: string; outputEntity: string; submissionCount: number };
const fields: Field[] = [{ key: 'name', label: 'نام و نام خانوادگی' }, { key: 'phoneNumber', label: 'شماره تماس' }, { key: 'emailAddress', label: 'ایمیل' }, { key: 'accountName', label: 'نام شرکت' }, { key: 'description', label: 'توضیحات' }];

export const WebformSettings: React.FC = () => {
  const [forms, setForms] = useState<Webform[]>([]);
  const [users, setUsers] = useState<Array<{ id: string; name: string; isActive?: boolean }>>([]);
  const [name, setName] = useState('');
  const [outputEntity, setOutputEntity] = useState('Lead');
  const [titlePrefix, setTitlePrefix] = useState('');
  const [introText, setIntroText] = useState('');
  const [thankYouMessage, setThankYouMessage] = useState('درخواست شما ثبت شد.');
  const [selectedFields, setSelectedFields] = useState<string[]>(['name', 'phoneNumber']);
  const [requiredFields, setRequiredFields] = useState<string[]>(['name', 'phoneNumber']);
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [pipelineId, setPipelineId] = useState('');
  const [pipelineStageId, setPipelineStageId] = useState('');
  const [leadSourceId, setLeadSourceId] = useState('');
  const [leadSources, setLeadSources] = useState<Array<{ id: string; name: string; isActive?: boolean }>>([]);
  const [pipelines, setPipelines] = useState<Array<{ id: string; name: string; stages?: Array<{ id: string; name: string }> }>>([]);
  const [allStages, setAllStages] = useState<Array<{ id: string; name: string; pipelineId?: string; order?: number }>>([]);
  const [createdUrl, setCreatedUrl] = useState('');
  const [message, setMessage] = useState('');
  const load = () => { void Promise.all([apiClient.get<{ list: Webform[] }>('/BidarWebform?maxSize=100'), apiClient.get<{ list: typeof users }>('/User?maxSize=200'), apiClient.get<{ list: typeof pipelines }>('/Pipeline'), apiClient.get<{ list: typeof allStages }>('/PipelineStage?maxSize=200'), apiClient.get<{ list: typeof leadSources }>('/BidarLeadSource?maxSize=100')]).then(([formList, userList, pipelineList, stageList, sourceList]) => { setForms(formList.list || []); setUsers((userList.list || []).filter((user) => user.isActive !== false)); setPipelines(pipelineList.list || []); setAllStages(stageList.list || []); setLeadSources((sourceList.list || []).filter((source) => source.isActive !== false)); }).catch((cause: unknown) => setMessage(cause instanceof Error ? cause.message : 'دریافت فرم‌ها ناموفق بود.')); };
  useEffect(load, []);
  const activePipeline = pipelines.find((pipeline) => pipeline.id === pipelineId) || pipelines[0];
  const activeStages = allStages.filter((stage) => stage.pipelineId === activePipeline?.id).sort((a, b) => (a.order || 0) - (b.order || 0));
  const create = async () => {
    if (!name.trim() || selectedFields.length === 0 || requiredFields.some((key) => !selectedFields.includes(key))) { setMessage('نام فرم، یک فیلد و فیلدهای اجباری معتبر انتخاب کنید.'); return; }
    if (outputEntity === 'Opportunity' && (!activePipeline?.id || !pipelineStageId)) { setMessage('برای خروجی معامله، کاریز و مرحله را انتخاب کنید.'); return; }
    try {
      const response = await apiClient.post<{ url: string }>('/BidarWebform', { name: name.trim(), outputEntity, titlePrefix: titlePrefix.trim(), introText, thankYouMessage, fieldDefinitions: fields.filter((field) => selectedFields.includes(field.key)), requiredFields, assigneeIds, leadSourceId: leadSourceId || undefined, pipelineId: outputEntity === 'Opportunity' ? activePipeline?.id : undefined, pipelineStageId: outputEntity === 'Opportunity' ? pipelineStageId : undefined, status: 'Active' });
      setCreatedUrl(new URL(response.url, window.location.origin).toString()); setMessage('وب‌فرم فعال شد.'); await load();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'ساخت وب‌فرم ناموفق بود.'); }
  };
  const toggle = (items: string[], setItems: (next: string[]) => void, key: string) => setItems(items.includes(key) ? items.filter((item) => item !== key) : [...items, key]);
  const embed = createdUrl ? `<iframe src="${createdUrl}" title="${name}" width="100%" height="720" loading="lazy"></iframe>` : '';
  return <section className="space-y-5" dir="rtl" aria-label="فرم‌ساز">
    <header><h2 className="text-lg font-bold">فرم‌ساز وب</h2><p className="text-sm text-slate-500">فرم عمومی بسازید و درخواست‌ها را به کارشناس‌های فروش توزیع کنید.</p></header>
    <div className="grid gap-4 rounded-xl border p-4 lg:grid-cols-2">
      <label className="grid gap-1 text-sm">نام فرم<input aria-label="نام فرم وب" value={name} onChange={(event) => setName(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">نوع خروجی<select aria-label="نوع خروجی وب‌فرم" value={outputEntity} onChange={(event) => setOutputEntity(event.target.value)} className="rounded border p-2"><option value="Lead">شخص</option><option value="Contact">مخاطب</option><option value="Opportunity">معامله</option><option value="BidarCareCard">کارت</option></select></label>
      <label className="grid gap-1 text-sm">پیشوند عنوان<input aria-label="پیشوند عنوان فرم" value={titlePrefix} onChange={(event) => setTitlePrefix(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">متن معرفی<textarea aria-label="متن معرفی فرم" value={introText} onChange={(event) => setIntroText(event.target.value)} className="rounded border p-2" /></label>
      <label className="grid gap-1 text-sm">پیام تشکر<textarea aria-label="پیام تشکر فرم" value={thankYouMessage} onChange={(event) => setThankYouMessage(event.target.value)} className="rounded border p-2" /></label>
      {outputEntity === 'Opportunity' && <><label className="grid gap-1 text-sm">کاریز هدف<select aria-label="کاریز وب‌فرم" value={activePipeline?.id || ''} onChange={(event) => { setPipelineId(event.target.value); setPipelineStageId(''); }} className="rounded border p-2">{pipelines.map((pipeline) => <option key={pipeline.id} value={pipeline.id}>{pipeline.name}</option>)}</select></label><label className="grid gap-1 text-sm">مرحله هدف<select aria-label="مرحله وب‌فرم" value={pipelineStageId} onChange={(event) => setPipelineStageId(event.target.value)} className="rounded border p-2"><option value="">انتخاب مرحله</option>{activeStages.map((stage) => <option key={stage.id} value={stage.id}>{stage.name}</option>)}</select></label><label className="grid gap-1 text-sm">شیوه آشنایی<select aria-label="شیوه آشنایی وب‌فرم" value={leadSourceId} onChange={(event) => setLeadSourceId(event.target.value)} className="rounded border p-2"><option value="">انتخاب شیوه</option>{leadSources.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}</select></label></>}
      <fieldset className="space-y-2"><legend className="text-sm font-semibold">فیلدهای فرم</legend>{fields.map((field) => <div key={field.key} className="flex items-center gap-3 text-sm"><label className="flex items-center gap-1"><input type="checkbox" checked={selectedFields.includes(field.key)} onChange={() => toggle(selectedFields, setSelectedFields, field.key)} />{field.label}</label><label className="flex items-center gap-1 text-xs"><input type="checkbox" aria-label={`اجباری ${field.label}`} checked={requiredFields.includes(field.key)} disabled={!selectedFields.includes(field.key)} onChange={() => toggle(requiredFields, setRequiredFields, field.key)} />اجباری</label></div>)}</fieldset>
      <fieldset className="space-y-2"><legend className="text-sm font-semibold">توزیع نوبتی بین کارشناسان</legend>{users.map((user) => <label key={user.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={assigneeIds.includes(user.id)} onChange={() => toggle(assigneeIds, setAssigneeIds, user.id)} />{user.name}</label>)}</fieldset>
      <button type="button" onClick={() => void create()} className="self-end rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white">افزودن وب‌فرم جدید</button>
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
    {createdUrl && <section aria-label="اشتراک‌گذاری" className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm"><h3 className="font-semibold">اشتراک‌گذاری</h3><a href={createdUrl} className="break-all text-emerald-800 underline">{createdUrl}</a><label className="grid gap-1">کد iframe<textarea readOnly aria-label="کد iframe" value={embed} className="w-full rounded border bg-white p-2 font-mono text-xs" /></label><p className="text-xs text-slate-600">این لینک را می‌توانید برای ساخت QR Code در ابزار داخلی مرورگر استفاده کنید.</p></section>}
    <div className="space-y-2"><h3 className="font-semibold">وب‌فرم‌های ساخته‌شده</h3>{forms.map((form) => <article key={form.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"><span>{form.name} · {form.outputEntity} · {form.status}</span><span>{form.submissionCount || 0} ارسال</span></article>)}</div>
  </section>;
};
