import React, { useEffect, useMemo, useState } from 'react';
import { Search, StickyNote, Send } from 'lucide-react';
import { apiClient } from '../lib/api-client';
import { EspoListResponse } from '../types/espocrm';
import { renderPostWithMentions } from '../lib/mentions';
import { formatRelativeJalali, toPersianDigits } from '../lib/jalali';

type Note = { id: string; post?: string; name?: string; createdAt?: string; createdByName?: string; parentType?: string; parentId?: string; parentName?: string };
type Hashtag = { name: string; isActive?: boolean };
const tagPattern = /#[\p{L}\p{N}_-]+/gu;
const PAGE_SIZE = 16;

export const NotesFeedPage: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [configuredTags, setConfiguredTags] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const response = await apiClient.get<EspoListResponse<Note>>('/Note?maxSize=200&orderBy=createdAt&order=desc');
      setNotes(response.list || []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت یادداشت‌ها ناموفق بود.');
    }
  };

  useEffect(() => {
    void load();
    apiClient
      .get<EspoListResponse<Hashtag>>('/BidarNoteHashtag?maxSize=100')
      .then((response) => setConfiguredTags((response.list || []).filter((tag) => tag.isActive !== false).map((tag) => tag.name)))
      .catch(() => setConfiguredTags([]));
  }, []);

  const tags = useMemo(
    () => [...new Set([...configuredTags, ...notes.flatMap((note) => note.post?.match(tagPattern) || [])])].sort(),
    [notes, configuredTags],
  );

  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      if (selectedTag && !note.post?.includes(selectedTag)) return false;
      if (q) {
        const hay = `${note.post || ''} ${note.name || ''} ${note.parentName || ''} ${note.createdByName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, selectedTag, searchQuery]);

  const displayedNotes = useMemo(() => visibleNotes.slice(0, visibleLimit), [visibleNotes, visibleLimit]);
  const hasMore = visibleNotes.length > visibleLimit;

  const submitComment = async (note: Note) => {
    const value = comments[note.id]?.trim();
    if (!value) return;
    setError('');
    try {
      await apiClient.post('/Note', { name: 'پاسخ تیمی', post: value, parentType: 'Note', parentId: note.id });
      setComments((current) => ({ ...current, [note.id]: '' }));
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ثبت پاسخ ناموفق بود.');
    }
  };

  return (
    <main className="space-y-4" dir="rtl">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <StickyNote className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">فید یادداشت‌ها</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              یادداشت‌های پرونده‌ها و گفتگوهای تیمی ({toPersianDigits(visibleNotes.length)} مورد)
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            placeholder="جستجو در متن یا پرونده..."
            aria-label="جستجو در یادداشت‌ها"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pr-8 pl-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5" aria-label="فیلتر برچسب">
        <button
          type="button"
          aria-pressed={!selectedTag}
          onClick={() => {
            setSelectedTag('');
            setVisibleLimit(PAGE_SIZE);
          }}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer ${
            !selectedTag
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          همه برچسب‌ها
        </button>
        {tags.map((tag) => (
          <button
            key={tag}
            type="button"
            aria-pressed={selectedTag === tag}
            onClick={() => {
              setSelectedTag(tag);
              setVisibleLimit(PAGE_SIZE);
            }}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer ${
              selectedTag === tag
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {displayedNotes.map((note) => (
          <article
            key={note.id}
            className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-sm"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                    {note.createdByName || 'همکار'}
                  </span>
                  {note.parentName && (
                    <span className="truncate rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] text-slate-600 dark:text-slate-300">
                      پرونده: {note.parentName}
                    </span>
                  )}
                </div>
                {note.createdAt && (
                  <span className="shrink-0 text-[10px] text-slate-400">
                    {formatRelativeJalali(note.createdAt)}
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap text-xs leading-6 text-slate-800 dark:text-slate-100">
                {renderPostWithMentions(note.post || note.name || '')}
              </p>
            </div>

            {note.parentType !== 'Note' && (
              <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <input
                  aria-label={`پاسخ به یادداشت ${note.post || note.name}`}
                  value={comments[note.id] || ''}
                  onChange={(event) => setComments((current) => ({ ...current, [note.id]: event.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      void submitComment(note);
                    }
                  }}
                  placeholder="پاسخ تیمی..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
                <button
                  type="button"
                  onClick={() => void submitComment(note)}
                  disabled={!comments[note.id]?.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-40 transition cursor-pointer shrink-0"
                >
                  <Send className="w-3 h-3" />
                  <span>ثبت پاسخ</span>
                </button>
              </div>
            )}
          </article>
        ))}
        {!visibleNotes.length && (
          <p className="xl:col-span-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
            یادداشتی با این برچسب پیدا نشد.
          </p>
        )}
      </section>

      {hasMore && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            نمایش یادداشت‌های بیشتر ({toPersianDigits(visibleNotes.length - visibleLimit)} باقی‌مانده)
          </button>
        </div>
      )}
    </main>
  );
};
