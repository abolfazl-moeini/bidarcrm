import React, { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../../lib/api-client';
import { EspoListResponse } from '../../types/espocrm';

type History = { id: string; action?: string; actionName?: string; targetName?: string; userName?: string; createdAt?: string; targetType?: string };
const actions: Record<string, string> = { create: 'ایجاد', update: 'ویرایش', delete: 'حذف', merge: 'ادغام', login: 'ورود', logout: 'خروج' };

export const AuditLogSettings: React.FC = () => {
  const [rows, setRows] = useState<History[]>([]);
  const [action, setAction] = useState('');
  const [actor, setActor] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    apiClient.get<EspoListResponse<History>>('/ActionHistoryRecord?maxSize=200&orderBy=createdAt&order=desc').then((response) => { if (alive) setRows(response.list || []); }).catch((cause: unknown) => { if (alive) setError(cause instanceof Error ? cause.message : 'دریافت سوابق ناموفق بود.'); });
    return () => { alive = false; };
  }, []);
  const filtered = useMemo(() => rows.filter((row) => (!action || row.action === action) && (!actor || row.userName?.toLowerCase().includes(actor.toLowerCase()))), [rows, action, actor]);
  return <section className="space-y-4" dir="rtl">
    <header><h2 className="text-lg font-bold">سوابق فعالیت</h2><p className="text-sm text-slate-500">رویدادهای ثبت‌شده در سامانه</p></header>
    <div className="flex flex-wrap gap-3 rounded-xl border bg-white p-3 dark:bg-slate-900"><label className="space-y-1 text-sm">نوع رویداد<select aria-label="نوع رویداد" value={action} onChange={(event) => setAction(event.target.value)} className="block rounded border p-2"><option value="">همه رویدادها</option>{Object.entries(actions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="space-y-1 text-sm">کاربر<input aria-label="کاربر" value={actor} onChange={(event) => setActor(event.target.value)} className="block rounded border p-2" /></label></div>
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    <div className="overflow-x-auto rounded-xl border bg-white dark:bg-slate-900"><table className="w-full text-right text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="p-3">تاریخ</th><th className="p-3">کاربر</th><th className="p-3">رویداد</th><th className="p-3">موجودیت</th><th className="p-3">رکورد</th></tr></thead><tbody className="divide-y">{filtered.map((row) => <tr key={row.id}><td className="p-3">{row.createdAt || '—'}</td><td className="p-3">{row.userName || '—'}</td><td className="p-3">{row.actionName || actions[row.action || ''] || row.action || '—'}</td><td className="p-3">{row.targetType || '—'}</td><td className="p-3">{row.targetName || '—'}</td></tr>)}</tbody></table>{!filtered.length && <p className="p-6 text-center text-sm text-slate-500">سابقه‌ای با این فیلتر پیدا نشد.</p>}</div>
  </section>;
};
