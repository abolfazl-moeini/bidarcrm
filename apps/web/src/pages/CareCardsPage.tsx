import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardList, Plus, ChevronDown, ChevronUp, CheckCircle2, Clock, User } from 'lucide-react';
import { apiClient } from '../lib/api-client';
import { EspoListResponse, BidarCareCard } from '../types/espocrm';
import { CustomFieldValuesEditor } from '../features/deals/components/CustomFieldValuesEditor';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { formatJalaliDate, toPersianDigits } from '../lib/jalali';

type Card = BidarCareCard;
type UserOption = { id: string; name: string };
type CardNote = { id: string; post?: string; createdAt?: string; parentId?: string; parentType?: string };
const statusLabels: Record<string, string> = { New: 'جدید', InProgress: 'در حال انجام', Waiting: 'در انتظار', Closed: 'بسته شده' };
const statusOrder = ['New', 'InProgress', 'Waiting', 'Closed'];
const statusHeaderColors: Record<string, string> = {
  New: 'border-t-sky-500',
  InProgress: 'border-t-indigo-500',
  Waiting: 'border-t-amber-500',
  Closed: 'border-t-emerald-500',
};
const typeLabels: Record<string, string> = { Activity: 'فعالیت‌محور', Kanban: 'کانبان', Ticket: 'تیکت' };
const priorityLabels: Record<string, string> = { Low: 'کم', Normal: 'معمولی', High: 'زیاد', Urgent: 'فوری' };
const priorityBadgeClasses: Record<string, string> = {
  Low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  Normal: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  High: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  Urgent: 'bg-rose-600 text-white',
};
const highPriority = (priority: string) => priority === 'High' || priority === 'Urgent';

export const CareCardsPage: React.FC<{ focusCreate?: boolean; onFocusHandled?: () => void }> = ({ focusCreate = false, onFocusHandled }) => {
  const [cards, setCards] = useState<Card[]>([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [composerOpen, setComposerOpen] = useState(true);
  const [name, setName] = useState('');
  const [cardType, setCardType] = useState('Activity');
  const [priority, setPriority] = useState('Normal');
  const [dateEnd, setDateEnd] = useState('');
  const [description, setDescription] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');
  const [users, setUsers] = useState<UserOption[]>([]);
  const [notes, setNotes] = useState<CardNote[]>([]);
  const [openTimelineId, setOpenTimelineId] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [dragCardId, setDragCardId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [cardsResponse, notesResponse] = await Promise.all([
        apiClient.get<EspoListResponse<Card>>('/BidarCareCard?maxSize=200'),
        apiClient.get<EspoListResponse<CardNote>>('/Note?maxSize=200&orderBy=createdAt&order=desc').catch(() => ({ list: [] })),
      ]);
      setCards(cardsResponse.list || []);
      setNotes((notesResponse.list || []).filter((note) => note.parentType === 'BidarCareCard'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت کارت‌ها ناموفق بود.');
    }
  };

  useEffect(() => {
    void load();
    apiClient.get<EspoListResponse<UserOption>>('/User?maxSize=200').then((response) => setUsers(response.list || [])).catch(() => setUsers([]));
  }, []);

  useEffect(() => {
    if (!focusCreate) return;
    setComposerOpen(true);
    nameInputRef.current?.focus();
    onFocusHandled?.();
  }, [focusCreate, onFocusHandled]);

  const visibleCards = useMemo(
    () => cards.filter((card) => !typeFilter || card.cardType === typeFilter),
    [cards, typeFilter],
  );

  const notesByCard = useMemo(() => {
    const map: Record<string, CardNote[]> = {};
    notes.forEach((note) => {
      if (!note.parentId) return;
      (map[note.parentId] ||= []).push(note);
    });
    return map;
  }, [notes]);

  const focusCreateForm = () => {
    setComposerOpen(true);
    window.setTimeout(() => {
      nameInputRef.current?.focus();
      nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 0);
  };

  const create = async () => {
    if (!name.trim()) {
      setError('عنوان کارت الزامی است.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const created = await apiClient.post<{ id: string }>('/BidarCareCard', {
        name: name.trim(),
        cardType,
        priority,
        status: 'New',
        dateEnd: dateEnd || undefined,
        description: description.trim() || undefined,
        assignedUserId: assignedUserId || undefined,
      });
      if (description.trim() && created.id) {
        await apiClient.post('/Note', { parentType: 'BidarCareCard', parentId: created.id, post: description.trim() }).catch(() => undefined);
      }
      setName('');
      setDescription('');
      setDateEnd('');
      setAssignedUserId('');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ساخت کارت ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (card: Card, status: string) => {
    try {
      await apiClient.put(`/BidarCareCard/${card.id}`, { status });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تغییر وضعیت ناموفق بود.');
    }
  };

  return (
    <main className="space-y-5" dir="rtl">
      {/* Clean Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">کارت‌های پیگیری</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              کارت‌های فعالیت‌محور، کانبان و پشتیبانی پس از فروش ({toPersianDigits(visibleCards.length)} کارت)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="نوع کاریز کارت‌ها" className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
            {([['', 'همه'], ['Activity', 'فعالیت‌محور'], ['Kanban', 'کانبان'], ['Ticket', 'تیکت']] as const).map(([value, label]) => (
              <button
                key={value || 'all'}
                type="button"
                aria-pressed={typeFilter === value}
                onClick={() => setTypeFilter(value)}
                className={`rounded-lg px-2.5 py-1.5 font-medium transition cursor-pointer ${
                  typeFilter === value
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={focusCreateForm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>افزودن کارت</span>
          </button>
        </div>
      </header>

      {/* Collapsible Compact Card Composer */}
      <section
        aria-label="ساخت کارت پیگیری"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/50">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">ثبت سریع کارت پیگیری</span>
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
          >
            {composerOpen ? (
              <>
                <span>جمع‌کردن فرم</span>
                <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <span>بازکردن فرم</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>

        {composerOpen && (
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300 lg:col-span-2">
                <span>عنوان کارت</span>
                <input
                  ref={nameInputRef}
                  aria-label="عنوان کارت"
                  value={name}
                  placeholder="مثلاً: پیگیری نصب و آموزش مشتری"
                  onChange={(event) => setName(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </label>

              <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span>نوع کارت</span>
                <select
                  aria-label="نوع کارت"
                  value={cardType}
                  onChange={(event) => setCardType(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Activity">فعالیت‌محور</option>
                  <option value="Kanban">کانبان</option>
                  <option value="Ticket">تیکت</option>
                </select>
              </label>

              <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span>اولویت</span>
                <select
                  aria-label="اولویت کارت"
                  value={priority}
                  onChange={(event) => setPriority(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {Object.entries(priorityLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span>مسئول کارت</span>
                <select
                  aria-label="مسئول کارت"
                  value={assignedUserId}
                  onChange={(event) => setAssignedUserId(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="">بدون مسئول</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>{user.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-start">
              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span className="block">سررسید</span>
                <JalaliDateInput
                  ariaLabel="سررسید کارت"
                  format="iso"
                  placeholder="انتخاب تاریخ شمسی"
                  value={dateEnd}
                  onChange={setDateEnd}
                />
              </div>

              <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300 lg:col-span-4">
                <span>شرح</span>
                <textarea
                  aria-label="شرح کارت"
                  value={description}
                  placeholder="توضیحات کوتاه یا شرح پیگیری..."
                  onChange={(event) => setDescription(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  rows={1}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="min-h-[1rem]">
                {error && <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void create()}
                className="inline-flex items-center justify-center rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50 transition cursor-pointer"
              >
                {saving ? 'در حال ذخیره...' : 'ذخیره کارت'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Clean Kanban Board */}
      <section aria-label="تابلوی کارت‌ها" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        {statusOrder.map((status) => {
          const columnCards = visibleCards.filter((card) => card.status === status);
          return (
            <div
              key={status}
              data-testid={`care-column-${status}`}
              onDragOver={(event) => {
                event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                const cardId = event.dataTransfer.getData('application/x-bidar-care-card') || dragCardId;
                const card = cards.find((item) => item.id === cardId);
                if (card && card.status !== status) void updateStatus(card, status);
                setDragCardId('');
              }}
              className={`space-y-3 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-2 ${statusHeaderColors[status]} bg-slate-50/80 dark:bg-slate-900/50 p-3 min-h-[220px]`}
            >
              <h2 className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100 px-1">
                <span>{statusLabels[status]}</span>
                <span className="rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                  {toPersianDigits(columnCards.length)}
                </span>
              </h2>

              <div className="space-y-2.5">
                {columnCards.map((card) => {
                  const timeline = [...(notesByCard[card.id] || [])];
                  if (card.description && !timeline.some((note) => note.post === card.description)) {
                    timeline.unshift({ id: `${card.id}-description`, post: card.description, parentId: card.id });
                  }
                  return (
                    <article
                      key={card.id}
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData('application/x-bidar-care-card', card.id);
                        event.dataTransfer.effectAllowed = 'move';
                        setDragCardId(card.id);
                      }}
                      onDragEnd={() => setDragCardId('')}
                      className="space-y-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-sm hover:border-emerald-500/40 transition cursor-grab active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-xs leading-5 text-slate-900 dark:text-slate-100">
                          {card.name}
                        </h3>
                        {highPriority(card.priority) ? (
                          <span
                            aria-label={card.priority === 'Urgent' ? 'پرچم اولویت فوری' : 'پرچم اولویت بالا'}
                            title={priorityLabels[card.priority]}
                            className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300 shrink-0"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                            {priorityLabels[card.priority]}
                          </span>
                        ) : (
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium shrink-0 ${priorityBadgeClasses[card.priority] || priorityBadgeClasses.Normal}`}>
                            {priorityLabels[card.priority]}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5">
                          {typeLabels[card.cardType]}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {card.assignedUserName || 'بدون مسئول'}
                        </span>
                        {card.dateEnd && (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                            <Clock className="w-3 h-3" />
                            {formatJalaliDate(card.dateEnd)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                        <label className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="sr-only">وضعیت</span>
                          <select
                            aria-label={`وضعیت ${card.name}`}
                            value={card.status}
                            onChange={(event) => void updateStatus(card, event.target.value)}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-[11px] text-slate-800 dark:text-slate-100"
                          >
                            {Object.entries(statusLabels).map(([value, label]) => (
                              <option key={value} value={value}>{label}</option>
                            ))}
                          </select>
                        </label>

                        <div className="flex items-center gap-1.5">
                          {card.status !== 'Closed' && (
                            <button
                              type="button"
                              aria-label={`بستن کارت ${card.name}`}
                              onClick={() => void updateStatus(card, 'Closed')}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>بستن</span>
                            </button>
                          )}
                          <button
                            type="button"
                            aria-expanded={openTimelineId === card.id}
                            onClick={() => setOpenTimelineId((current) => (current === card.id ? '' : card.id))}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                          >
                            سابقه
                          </button>
                        </div>
                      </div>

                      {/* Collapsible Custom Fields (keeps Kanban cards clean) */}
                      <details className="text-[11px] text-slate-500 dark:text-slate-400">
                        <summary className="cursor-pointer select-none hover:text-slate-800 dark:hover:text-slate-200">
                          فیلدهای سفارشی
                        </summary>
                        <div className="mt-2">
                          <CustomFieldValuesEditor entityType="BidarCareCard" recordId={card.id} />
                        </div>
                      </details>

                      {openTimelineId === card.id && (
                        <ul aria-label={`خط زمانی ${card.name}`} className="space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-2 text-[11px]">
                          {timeline.length ? (
                            timeline.map((note) => (
                              <li key={note.id} className="rounded-lg bg-slate-50 dark:bg-slate-800/80 p-2 text-slate-700 dark:text-slate-200">
                                {note.post}
                              </li>
                            ))
                          ) : (
                            <li className="text-slate-400">یادداشتی ثبت نشده است.</li>
                          )}
                        </ul>
                      )}
                    </article>
                  );
                })}
                {!columnCards.length && (
                  <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-400">
                    کارتی در این مرحله نیست.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {!visibleCards.length && (
        <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
          هنوز کارتی ثبت نشده است.
        </p>
      )}
    </main>
  );
};
