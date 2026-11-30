import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';
import { EspoListResponse } from '../../types/espocrm';

type Hashtag = { id: string; name: string; isActive?: boolean };
export const NoteHashtagSettings: React.FC = () => {
  const [hashtags, setHashtags] = useState<Hashtag[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = async () => {
    try { const response = await apiClient.get<EspoListResponse<Hashtag>>('/BidarNoteHashtag?maxSize=100'); setHashtags(response.list || []); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'دریافت برچسب‌ها ناموفق بود.'); }
  };
  useEffect(() => { void load(); }, []);
  const add = async () => {
    const clean = name.trim().replace(/^#+/, '').replace(/\s+/g, '_');
    if (!clean || clean.length > 50) { setError('نام برچسب باید بین ۱ تا ۵۰ نویسه باشد.'); return; }
    const full = `#${clean}`;
    const existing = hashtags.find((tag) => tag.name === full);
    try {
      setError(''); setNotice('');
      if (existing) {
        if (existing.isActive === false) await apiClient.put(`/BidarNoteHashtag/${existing.id}`, { isActive: true });
        else setNotice('این برچسب از قبل وجود دارد.');
      } else {
        await apiClient.post('/BidarNoteHashtag', { name: full, isActive: true });
      }
      setName(''); await load();
    } catch (cause) {
      // Unique index also covers soft-deleted rows: a concurrent/leftover
      // duplicate surfaces as 500 — reload and reuse instead of failing.
      if (String(cause).includes('500') || (cause instanceof Error && cause.message.includes('500'))) {
        await load();
        setNotice('این برچسب از قبل وجود دارد.');
        setName('');
      } else {
        setError(cause instanceof Error ? cause.message : 'ثبت برچسب ناموفق بود.');
      }
    }
  };
  const toggle = async (tag: Hashtag) => {
    try { await apiClient.put(`/BidarNoteHashtag/${tag.id}`, { isActive: tag.isActive === false }); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'تغییر وضعیت برچسب ناموفق بود.'); }
  };
  return <section className="max-w-2xl space-y-4" dir="rtl"><header><h2 className="text-lg font-bold">برچسب‌های یادداشت</h2><p className="text-sm text-slate-500">برچسب‌های آماده برای یادداشت‌ها و فیلتر فید</p></header><div className="flex gap-2 rounded-xl border bg-white p-4 dark:bg-slate-900"><label className="flex-1 space-y-1 text-sm">برچسب جدید<input aria-label="برچسب جدید" value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded border p-2" /></label><button type="button" onClick={() => void add()} className="self-end rounded bg-emerald-600 px-3 py-2 text-xs text-white">افزودن برچسب</button></div>{error && <p role="alert" className="text-sm text-rose-600">{error}</p>}{notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}<ul className="divide-y rounded-xl border">{hashtags.map((tag) => <li key={tag.id} className="flex items-center justify-between p-3 text-sm"><span className={tag.isActive === false ? 'text-slate-400 line-through' : ''}>{tag.name}</span><button type="button" onClick={() => void toggle(tag)} className="text-xs text-emerald-700">{tag.isActive === false ? 'فعال کردن' : 'غیرفعال کردن'}</button></li>)}</ul></section>;
};
