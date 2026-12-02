import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';
import { EspoListResponse } from '../../types/espocrm';

type HistoryRecord = { id: string; targetId?: string; targetType?: string; targetName?: string; action?: string; actionName?: string; userName?: string; createdAt?: string };

export const RecordHistory: React.FC<{ entityType: 'Contact' | 'Account' | 'Opportunity'; recordId: string }> = ({ entityType, recordId }) => {
  const [rows, setRows] = useState<HistoryRecord[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    apiClient.get<EspoListResponse<HistoryRecord>>('/ActionHistoryRecord?maxSize=200&orderBy=createdAt&order=desc')
      .then((result) => { if (active) setRows((result.list || []).filter((item) => item.targetId === recordId && item.targetType === entityType)); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'دریافت سابقه ناموفق بود.'); });
    return () => { active = false; };
  }, [entityType, recordId]);
  return <section className="rounded-xl border p-4" aria-label="سابقه تغییرات پرونده"><h2 className="mb-3 font-bold">سابقه تغییرات</h2>{error && <p role="alert" className="text-sm text-rose-600">{error}</p>}{rows.length ? <ol className="divide-y">{rows.map((row) => <li key={row.id} className="py-2 text-sm"><span>{row.actionName || row.action || 'تغییر'}</span><span className="mx-2 text-slate-500">{row.userName || 'سامانه'}</span><time className="text-xs text-slate-500">{row.createdAt || ''}</time></li>)}</ol> : !error && <p className="text-sm text-slate-500">سابقه‌ای برای این پرونده ثبت نشده است.</p>}</section>;
};
