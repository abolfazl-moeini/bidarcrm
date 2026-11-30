import React, { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../lib/api-client';
import { EspoListResponse } from '../types/espocrm';
import { renderPostWithMentions } from '../lib/mentions';

type Note = { id: string; post?: string; name?: string; createdAt?: string; createdByName?: string; parentType?: string; parentId?: string; parentName?: string };
type Hashtag = { name: string; isActive?: boolean };
const tagPattern = /#[\p{L}\p{N}_-]+/gu;

export const NotesFeedPage: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [configuredTags, setConfiguredTags] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState('');
  const [comments, setComments] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const load = async () => {
    try { const response = await apiClient.get<EspoListResponse<Note>>('/Note?maxSize=200&orderBy=createdAt&order=desc'); setNotes(response.list || []); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'دریافت یادداشت‌ها ناموفق بود.'); }
  };
  useEffect(() => {
    void load();
    apiClient.get<EspoListResponse<Hashtag>>('/BidarNoteHashtag?maxSize=100').then((response) => setConfiguredTags((response.list || []).filter((tag) => tag.isActive !== false).map((tag) => tag.name))).catch(() => setConfiguredTags([]));
  }, []);
  const tags = useMemo(() => [...new Set([...configuredTags, ...notes.flatMap((note) => note.post?.match(tagPattern) || [])])].sort(), [notes, configuredTags]);
  const visibleNotes = notes.filter((note) => !selectedTag || note.post?.includes(selectedTag));
  const submitComment = async (note: Note) => {
    const value = comments[note.id]?.trim();
    if (!value) return;
    setError('');
    try {
      await apiClient.post('/Note', { name: 'پاسخ تیمی', post: value, parentType: 'Note', parentId: note.id });
      setComments((current) => ({ ...current, [note.id]: '' }));
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ثبت پاسخ ناموفق بود.'); }
  };
  return <main className="space-y-4 p-4" dir="rtl">
    <header><h1 className="text-xl font-bold">فید یادداشت‌ها</h1><p className="text-sm text-slate-500">یادداشت‌های پرونده‌ها و گفتگوهای تیمی</p></header>
    <div className="flex flex-wrap gap-2" aria-label="فیلتر برچسب"><button type="button" aria-pressed={!selectedTag} onClick={() => setSelectedTag('')} className={`rounded-full border px-3 py-1.5 text-xs ${!selectedTag ? 'bg-emerald-600 text-white' : ''}`}>همه برچسب‌ها</button>{tags.map((tag) => <button key={tag} type="button" aria-pressed={selectedTag === tag} onClick={() => setSelectedTag(tag)} className={`rounded-full border px-3 py-1.5 text-xs ${selectedTag === tag ? 'bg-emerald-600 text-white' : ''}`}>{tag}</button>)}</div>
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    <section className="space-y-3">{visibleNotes.map((note) => <article key={note.id} className="space-y-3 rounded-xl border bg-white p-4 dark:bg-slate-900"><p className="whitespace-pre-wrap text-sm">{renderPostWithMentions(note.post || note.name || '')}</p><div className="flex flex-wrap gap-2 text-xs text-slate-500"><span>{note.createdByName || 'همکار'}</span>{note.parentName && <span>پرونده: {note.parentName}</span>}</div>{note.parentType !== 'Note' && <div className="flex gap-2"><input aria-label={`پاسخ به یادداشت ${note.post || note.name}`} value={comments[note.id] || ''} onChange={(event) => setComments((current) => ({ ...current, [note.id]: event.target.value }))} placeholder="پاسخ تیمی بنویسید…" className="min-w-0 flex-1 rounded border p-2 text-sm" /><button type="button" onClick={() => void submitComment(note)} disabled={!comments[note.id]?.trim()} className="rounded bg-emerald-600 px-3 text-xs text-white disabled:opacity-50">ثبت پاسخ</button></div>}</article>)}{!visibleNotes.length && <p className="rounded-xl border border-dashed p-8 text-center text-sm text-slate-500">یادداشتی با این برچسب پیدا نشد.</p>}</section>
  </main>;
};
