import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiClient } from '../../lib/api-client';
import { EspoListResponse, Pipeline, PipelineStage } from '../../types/espocrm';
import { resolveEspoStageEnum } from '../kanban/hooks/useKanbanDeals';

type StageDraft = { id?: string; name: string; probability: number; rottenDays: number | ''; staleDays: number | '' };
const newStage = (): StageDraft => ({ name: '', probability: 0, rottenDays: '', staleDays: '' });

/** §1: keep the edited pipeline in the URL hash so reloads restore context. */
function writePipelineHash(id: string): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  if (id) params.set('pipeline', id); else params.delete('pipeline');
  window.location.hash = params.toString();
}

/** Create, edit, order, and safely remove sales pipelines and their stages. */
export const PipelineManagement: React.FC = () => {
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [pipelineId, setPipelineId] = useState('');
  const [name, setName] = useState('');
  const [globalStaleDays, setGlobalStaleDays] = useState<number | ''>('');
  const [globalStaleEnabled, setGlobalStaleEnabled] = useState(false);
  const [stages, setStages] = useState<StageDraft[]>([newStage()]);
  const [pendingRemovalId, setPendingRemovalId] = useState('');
  const [migrationTargetId, setMigrationTargetId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const loadPipelines = async () => {
    try {
      const response = await apiClient.get<EspoListResponse<Pipeline>>('/Pipeline?maxSize=100&where[0][type]=equals&where[0][attribute]=entityType&where[0][value]=Opportunity');
      setPipelines(response.list || []);
      return response.list || [];
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'دریافت کاریزها ناموفق بود.'); return []; }
  };
  useEffect(() => {
    void (async () => {
      const list = await loadPipelines();
      // §1: restore the pipeline selected before reload (deep-linkable settings).
      const match = typeof window === 'undefined' ? null : window.location.hash.match(/pipeline=([\w-]+)/);
      if (match && list.some((pipeline) => pipeline.id === match[1])) await selectPipeline(match[1], list);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadStages = async (id: string) => {
    const response = await apiClient.get<EspoListResponse<PipelineStage>>(`/PipelineStage?maxSize=100&orderBy=order&where[0][type]=equals&where[0][attribute]=pipelineId&where[0][value]=${encodeURIComponent(id)}`);
    setStages((response.list || []).map((stage) => ({
      id: stage.id, name: stage.name, probability: Number(stage.probability || 0),
      rottenDays: stage.rottenDays || '', staleDays: stage.staleDays || '',
    })));
  };

  const selectPipeline = async (id: string, list: Pipeline[] = pipelines) => {
    setError(''); setMessage(''); setPendingRemovalId(''); setPipelineId(id);
    writePipelineHash(id);
    const pipeline = list.find((item) => item.id === id);
    if (!pipeline) { setName(''); setGlobalStaleDays(''); setGlobalStaleEnabled(false); setStages([newStage()]); return; }
    setName(pipeline.name);
    setGlobalStaleDays(pipeline.globalStaleDays || '');
    setGlobalStaleEnabled(Boolean(pipeline.globalStaleDays));
    try { await loadStages(id); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'دریافت مراحل کاریز ناموفق بود.'); }
  };

  const updateStage = (index: number, patch: Partial<StageDraft>) =>
    setStages((current) => current.map((stage, i) => i === index ? { ...stage, ...patch } : stage));

  const moveStage = (index: number, offset: -1 | 1) => setStages((current) => {
    const target = index + offset;
    if (target < 0 || target >= current.length) return current;
    const next = [...current]; [next[index], next[target]] = [next[target], next[index]];
    return next;
  });

  const persist = async () => {
    setError(''); setMessage('');
    if (!name.trim() || !stages.length || stages.some((stage) => !stage.name.trim())) {
      setError('نام کاریز و حداقل یک مرحله الزامی است.'); return;
    }
    if (stages.some((stage) => stage.probability < 0 || stage.probability > 100)) {
      setError('احتمال موفقیت باید بین صفر تا صد باشد.'); return;
    }
    setSaving(true);
    try {
      const pipelinePayload = {
        name: name.trim(), entityType: 'Opportunity', field: 'stage', isAvailableForAll: true,
        globalStaleDays: globalStaleEnabled && globalStaleDays !== '' ? Number(globalStaleDays) : null,
      };
      let targetPipelineId = pipelineId;
      if (targetPipelineId) await apiClient.put(`/Pipeline/${targetPipelineId}`, pipelinePayload);
      else targetPipelineId = (await apiClient.post<{ id: string }>('/Pipeline', pipelinePayload)).id;
      const orderedIds: string[] = [];
      for (const stage of stages) {
        const payload = {
          name: stage.name.trim(), mappedStatus: resolveEspoStageEnum(stage.name), probability: Number(stage.probability),
          rottenDays: stage.rottenDays === '' ? null : Number(stage.rottenDays),
          staleDays: stage.staleDays === '' ? null : Number(stage.staleDays),
        };
        if (stage.id) {
          await apiClient.put(`/PipelineStage/${stage.id}`, payload);
          orderedIds.push(stage.id);
        } else {
          const created = await apiClient.post<{ id: string }>('/PipelineStage', { ...payload, pipelineId: targetPipelineId });
          orderedIds.push(created.id);
        }
      }
      const savedStages = await apiClient.get<EspoListResponse<PipelineStage>>(`/PipelineStage?maxSize=100&where[0][type]=equals&where[0][attribute]=pipelineId&where[0][value]=${encodeURIComponent(targetPipelineId)}`);
      const orderedSet = new Set(orderedIds);
      const completeOrder = [...orderedIds, ...(savedStages.list || []).map((stage) => stage.id).filter((id) => id && !orderedSet.has(id))];
      await apiClient.post(`/BidarPipeline/${targetPipelineId}/reorderStages`, { stageIds: completeOrder });
      setPipelineId(targetPipelineId);
      writePipelineHash(targetPipelineId);
      setMessage('تغییرات کاریز ذخیره شد.');
      await loadPipelines();
      await loadStages(targetPipelineId);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ذخیره کاریز ناموفق بود.'); }
    finally { setSaving(false); }
  };

  const removeStage = async (stage: StageDraft, index: number) => {
    if (!stage.id) { setStages((current) => current.filter((_, i) => i !== index)); return; }
    setPendingRemovalId(stage.id); setMigrationTargetId(stages.find((candidate) => candidate.id && candidate.id !== stage.id)?.id || '');
  };

  const migrateAndRemove = async (stageId: string) => {
    if (!migrationTargetId) { setError('مرحله مقصد مهاجرت معاملات را انتخاب کنید.'); return; }
    setSaving(true); setError('');
    try {
      await apiClient.post(`/BidarPipelineStage/${stageId}/migrate`, { targetStageId: migrationTargetId });
      await apiClient.delete(`/PipelineStage/${stageId}`);
      setStages((current) => current.filter((stage) => stage.id !== stageId));
      setPendingRemovalId(''); setMessage('معاملات منتقل و مرحله حذف شد.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'مهاجرت معاملات و حذف مرحله ناموفق بود.'); }
    finally { setSaving(false); }
  };

  return <section className="space-y-5" dir="rtl">
    <header><h2 className="text-lg font-bold">مدیریت کاریزها</h2><p className="text-sm text-slate-500">کاریزها و مراحل آن‌ها را تعریف و مرتب کنید.</p></header>
    <label className="block max-w-xl space-y-1 text-sm">کاریزهای موجود<select aria-label="کاریزهای موجود" value={pipelineId} onChange={(event) => void selectPipeline(event.target.value)} className="w-full rounded-lg border p-2"><option value="">ایجاد کاریز جدید</option>{pipelines.map((pipeline) => <option key={pipeline.id} value={pipeline.id}>{pipeline.name}</option>)}</select></label>
    <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2">
      <label className="space-y-1 text-sm">نام کاریز<input aria-label="نام کاریز" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border p-2" /></label>
      <div className="space-y-2"><label className="flex items-center gap-2 text-sm"><input aria-label="فاسد شدن معامله" type="checkbox" checked={globalStaleEnabled} onChange={(e) => setGlobalStaleEnabled(e.target.checked)} />فاسد شدن معامله</label>{globalStaleEnabled && <label className="space-y-1 text-sm">آستانه فاسد شدن کلی (روز)<input aria-label="آستانه فاسد شدن کلی" type="number" min="1" value={globalStaleDays} onChange={(e) => setGlobalStaleDays(e.target.value ? Number(e.target.value) : '')} className="w-full rounded-lg border p-2" /></label>}</div>
      <div className="space-y-3 sm:col-span-2">
        {stages.map((stage, index) => <div key={stage.id || `new-${index}`} className="grid gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800 sm:grid-cols-4">
          <label className="space-y-1 text-xs">نام مرحله {index + 1}<input aria-label={`نام مرحله ${index + 1}`} value={stage.name} onChange={(e) => updateStage(index, { name: e.target.value })} className="w-full rounded border p-2" /></label>
          <label className="space-y-1 text-xs">احتمال موفقیت مرحله {index + 1} (%)<input aria-label={`احتمال موفقیت مرحله ${index + 1}`} type="number" min="0" max="100" value={stage.probability} onChange={(e) => updateStage(index, { probability: Number(e.target.value) })} className="w-full rounded border p-2" /></label>
          <label className="space-y-1 text-xs">راکد پس از (روز)<input aria-label={`روز راکد مرحله ${index + 1}`} type="number" min="1" value={stage.rottenDays} onChange={(e) => updateStage(index, { rottenDays: e.target.value ? Number(e.target.value) : '' })} className="w-full rounded border p-2" /></label>
          <div className="flex items-end gap-1"><label className="flex-1 space-y-1 text-xs">فاسد پس از (روز)<input aria-label={`روز فاسد مرحله ${index + 1}`} type="number" min="1" value={stage.staleDays} onChange={(e) => updateStage(index, { staleDays: e.target.value ? Number(e.target.value) : '' })} className="w-full rounded border p-2" /></label><div className="flex"><button type="button" aria-label={`بالا بردن مرحله ${index + 1}`} disabled={index === 0} onClick={() => moveStage(index, -1)} className="rounded p-2 disabled:opacity-30">↑</button><button type="button" aria-label={`پایین بردن مرحله ${index + 1}`} disabled={index === stages.length - 1} onClick={() => moveStage(index, 1)} className="rounded p-2 disabled:opacity-30">↓</button><button type="button" aria-label={`حذف مرحله ${index + 1}`} disabled={stages.length === 1} onClick={() => void removeStage(stage, index)} className="rounded p-2 text-rose-600 disabled:opacity-30"><Trash2 size={16} /></button></div></div>
          {pendingRemovalId === stage.id && <div className="space-y-2 rounded border border-amber-300 bg-amber-50 p-2 text-xs sm:col-span-4"><p>معاملات این مرحله به کدام مرحله منتقل شوند؟</p><div className="flex gap-2"><select aria-label={`مرحله مقصد حذف ${stage.name}`} value={migrationTargetId} onChange={(event) => setMigrationTargetId(event.target.value)} className="flex-1 rounded border p-2">{stages.filter((candidate) => candidate.id && candidate.id !== stage.id).map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}</select><button type="button" disabled={saving || !migrationTargetId} onClick={() => void migrateAndRemove(stage.id!)} className="rounded bg-rose-600 px-3 py-2 text-white disabled:opacity-50">مهاجرت و حذف مرحله</button><button type="button" onClick={() => setPendingRemovalId('')} className="rounded border px-3">انصراف</button></div></div>}
        </div>)}
      </div>
      <div className="flex gap-2 sm:col-span-2"><button type="button" onClick={() => setStages((current) => [...current, newStage()])} className="rounded-lg border px-3 py-2 text-sm"><Plus className="ml-1 inline" size={15} />افزودن مرحله</button><button type="button" onClick={() => void persist()} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'در حال ذخیره…' : pipelineId ? 'ذخیره تغییرات کاریز' : 'ایجاد کاریز جدید'}</button></div>
      {error && <p role="alert" className="text-sm text-rose-600 sm:col-span-2">{error}</p>}{message && <p role="status" className="text-sm text-emerald-700 sm:col-span-2">{message}</p>}
      {stages.some((stage) => (stage.name || '').trim()) && <p className="text-xs text-slate-500 sm:col-span-2">مراحل کاریز: {stages.filter((stage) => (stage.name || '').trim()).map((stage) => stage.name.trim()).join('، ')}</p>}
    </div>
  </section>;
};
