import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X, ArrowLeftRight } from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { EspoListResponse, Pipeline, PipelineStage } from '../../../types/espocrm';
import { queryKeys } from '../../../lib/query-keys';
import { ModalPortal } from '../../../components/common/ModalPortal';

type Props = { dealId: string; sourcePipelineId: string; pipelines: Pipeline[]; onClose: () => void; onTransferred: () => void };

export const PipelineTransferModal: React.FC<Props> = ({ dealId, sourcePipelineId, pipelines, onClose, onTransferred }) => {
  const queryClient = useQueryClient();
  const choices = pipelines.filter((pipeline) => pipeline.id !== sourcePipelineId);
  const [pipelineId, setPipelineId] = useState(choices[0]?.id || '');
  const [stageId, setStageId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const stagesQuery = useQuery<EspoListResponse<PipelineStage>>({
    queryKey: ['pipelineStages', pipelineId],
    enabled: Boolean(pipelineId),
    queryFn: () => apiClient.get(`/PipelineStage?maxSize=100&orderBy=order&where[0][type]=equals&where[0][attribute]=pipelineId&where[0][value]=${encodeURIComponent(pipelineId)}`),
  });
  useEffect(() => { setStageId(stagesQuery.data?.list?.[0]?.id || ''); }, [stagesQuery.data]);

  const transfer = async () => {
    if (!pipelineId || !stageId) { setError('کاریز و مرحله مقصد را انتخاب کنید.'); return; }
    setSaving(true); setError('');
    try {
      await apiClient.post(`/BidarOpportunity/${encodeURIComponent(dealId)}/movePipeline`, { targetPipelineId: pipelineId, targetStageId: stageId });
      await queryClient.invalidateQueries({ queryKey: queryKeys.deals.all });
      onTransferred();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'انتقال معامله ناموفق بود.'); }
    finally { setSaving(false); }
  };

  return <ModalPortal label="انتقال به کاریز دیگر" labelledBy="pipeline-transfer-title" onClose={onClose}>
    <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900">
      <header className="flex items-center justify-between"><h2 id="pipeline-transfer-title" className="flex items-center gap-2 font-bold"><ArrowLeftRight size={18} />انتقال به کاریز دیگر</h2><button type="button" aria-label="بستن" onClick={onClose}><X size={18} /></button></header>
      <label className="block space-y-1 text-sm">کاریز<select aria-label="کاریز مقصد" value={pipelineId} onChange={(event) => { setPipelineId(event.target.value); setStageId(''); }} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-slate-900 dark:text-slate-100"><option value="">انتخاب کاریز</option>{choices.map((pipeline) => <option key={pipeline.id} value={pipeline.id}>{pipeline.name}</option>)}</select></label>
      <label className="block space-y-1 text-sm">مرحله کاریز<select aria-label="مرحله کاریز" value={stageId} onChange={(event) => setStageId(event.target.value)} disabled={!pipelineId || stagesQuery.isLoading} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-slate-900 dark:text-slate-100"><option value="">انتخاب مرحله</option>{(stagesQuery.data?.list || []).map((stage) => <option key={stage.id} value={stage.id}>{stage.name}</option>)}</select></label>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <footer className="flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm">انصراف</button><button type="button" disabled={saving || !stageId} onClick={() => void transfer()} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'در حال انتقال…' : 'منتقل شود'}</button></footer>
    </div>
  </ModalPortal>;
};
