import React, { useEffect, useMemo, useRef, useState } from 'react';
import { apiClient } from '../lib/api-client';
import { EspoListResponse, BidarCareCard } from '../types/espocrm';
import { CustomFieldValuesEditor } from '../features/deals/components/CustomFieldValuesEditor';

type Card = BidarCareCard;
type UserOption = { id: string; name: string };
type CardNote = { id: string; post?: string; createdAt?: string; parentId?: string; parentType?: string };
const statusLabels: Record<string, string> = { New: 'جدید', InProgress: 'در حال انجام', Waiting: 'در انتظار', Closed: 'بسته شده' };
const statusOrder = ['New', 'InProgress', 'Waiting', 'Closed'];
const typeLabels: Record<string, string> = { Activity: 'فعالیت‌محور', Kanban: 'کانبان', Ticket: 'تیکت' };
const priorityLabels: Record<string, string> = { Low: 'کم', Normal: 'معمولی', High: 'زیاد', Urgent: 'فوری' };
const highPriority = (priority: string) => priority === 'High' || priority === 'Urgent';

export const CareCardsPage: React.FC<{ focusCreate?: boolean; onFocusHandled?: () => void }> = ({ focusCreate = false, onFocusHandled }) => {
  const [cards, setCards] = useState<Card[]>([]);
  const [typeFilter, setTypeFilter] = useState('');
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
    nameInputRef.current?.focus();
    nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const create = async () => {
    if (!name.trim()) { setError('عنوان کارت الزامی است.'); return; }
    setSaving(true); setError('');
    try {
      const created = await apiClient.post<{ id: string }>('/BidarCareCard', {
        name: name.trim(), cardType, priority, status: 'New',
        dateEnd: dateEnd || undefined, description: description.trim() || undefined,
        assignedUserId: assignedUserId || undefined,
      });
      if (description.trim() && created.id) {
        await apiClient.post('/Note', { parentType: 'BidarCareCard', parentId: created.id, post: description.trim() }).catch(() => undefined);
      }
      setName(''); setDescription(''); setDateEnd(''); setAssignedUserId(''); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ساخت کارت ناموفق بود.'); }
    finally { setSaving(false); }
  };
  const updateStatus = async (card: Card, status: string) => {
    try { await apiClient.put(`/BidarCareCard/${card.id}`, { status }); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'تغییر وضعیت ناموفق بود.'); }
  };

  return <main className="space-y-5 p-4" dir="rtl">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-xl font-bold">کارت‌های پیگیری</h1><p className="text-sm text-slate-500">کارت‌های فعالیت‌محور، کانبان و پشتیبانی پس از فروش</p></div>
      <button type="button" onClick={focusCreateForm} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">افزودن کارت</button>
    </header>
    <div role="group" aria-label="نوع کاریز کارت‌ها" className="flex flex-wrap gap-2 text-xs">
      {([['', 'همه'], ['Activity', 'فعالیت‌محور'], ['Kanban', 'کانبان'], ['Ticket', 'تیکت']] as const).map(([value, label]) => <button key={value || 'all'} type="button" aria-pressed={typeFilter === value} onClick={() => setTypeFilter(value)} className={`rounded-lg border px-3 py-1.5 ${typeFilter === value ? 'bg-emerald-600 text-white' : ''}`}>{label}</button>)}
    </div>
    <section className="grid gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 sm:grid-cols-2" aria-label="ساخت کارت پیگیری">
      <label className="space-y-1 text-sm">عنوان کارت<input ref={nameInputRef} aria-label="عنوان کارت" value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded border p-2" /></label>
      <label className="space-y-1 text-sm">نوع کارت<select aria-label="نوع کارت" value={cardType} onChange={(event) => setCardType(event.target.value)} className="w-full rounded border p-2"><option value="Activity">فعالیت‌محور</option><option value="Kanban">کانبان</option><option value="Ticket">تیکت</option></select></label>
      <label className="space-y-1 text-sm">اولویت<select aria-label="اولویت کارت" value={priority} onChange={(event) => setPriority(event.target.value)} className="w-full rounded border p-2">{Object.entries(priorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="space-y-1 text-sm">سررسید<input aria-label="سررسید کارت" type="date" value={dateEnd} onChange={(event) => setDateEnd(event.target.value)} className="w-full rounded border p-2" /></label>
      <label className="space-y-1 text-sm">مسئول کارت<select aria-label="مسئول کارت" value={assignedUserId} onChange={(event) => setAssignedUserId(event.target.value)} className="w-full rounded border p-2"><option value="">بدون مسئول</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
      <label className="space-y-1 text-sm sm:col-span-2">شرح<textarea aria-label="شرح کارت" value={description} onChange={(event) => setDescription(event.target.value)} className="w-full rounded border p-2" rows={2} /></label>
      <button type="button" disabled={saving} onClick={() => void create()} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">ذخیره کارت</button>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    </section>
    <section aria-label="تابلوی کارت‌ها" className="flex gap-4 overflow-x-auto pb-4">
      {statusOrder.map((status) => {
        const columnCards = visibleCards.filter((card) => card.status === status);
        return <div
          key={status}
          data-testid={`care-column-${status}`}
          onDragOver={(event) => { event.preventDefault(); }}
          onDrop={(event) => {
            event.preventDefault();
            const cardId = event.dataTransfer.getData('application/x-bidar-care-card') || dragCardId;
            const card = cards.find((item) => item.id === cardId);
            if (card && card.status !== status) void updateStatus(card, status);
            setDragCardId('');
          }}
          className="w-72 flex-shrink-0 space-y-3 rounded-2xl border bg-slate-100/70 p-3 dark:bg-slate-900/70"
        >
          <h2 className="flex items-center justify-between text-xs font-bold">{statusLabels[status]}<span className="rounded-full bg-slate-200 px-2 py-0.5 dark:bg-slate-700">{columnCards.length}</span></h2>
          {columnCards.map((card) => {
            const timeline = [...(notesByCard[card.id] || [])];
            if (card.description && !timeline.some((note) => note.post === card.description)) {
              timeline.unshift({ id: `${card.id}-description`, post: card.description, parentId: card.id });
            }
            return <article
              key={card.id}
              draggable
              onDragStart={(event) => { event.dataTransfer.setData('application/x-bidar-care-card', card.id); event.dataTransfer.effectAllowed = 'move'; setDragCardId(card.id); }}
              onDragEnd={() => setDragCardId('')}
              className="space-y-2 rounded-xl border bg-white p-3 shadow-sm dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-sm">{card.name}</h3>
                {highPriority(card.priority)
                  ? <span aria-label={card.priority === 'Urgent' ? 'پرچم اولویت فوری' : 'پرچم اولویت بالا'} title={priorityLabels[card.priority]} className="h-4 w-2 flex-shrink-0 rounded-full bg-rose-600" />
                  : <span className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-700">{priorityLabels[card.priority]}</span>}
              </div>
              <p className="text-xs text-slate-500">{typeLabels[card.cardType]} · {card.assignedUserName || 'بدون مسئول'}</p>
              <label className="flex items-center gap-2 text-xs">وضعیت<select aria-label={`وضعیت ${card.name}`} value={card.status} onChange={(event) => void updateStatus(card, event.target.value)} className="rounded border p-1">{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <CustomFieldValuesEditor entityType="BidarCareCard" recordId={card.id} />
              <div className="flex flex-wrap gap-2">
                {card.status !== 'Closed' && <button type="button" onClick={() => void updateStatus(card, 'Closed')} className="rounded-lg border px-2 py-1 text-xs">بستن کارت {card.name}</button>}
                <button type="button" aria-expanded={openTimelineId === card.id} onClick={() => setOpenTimelineId((current) => (current === card.id ? '' : card.id))} className="rounded-lg border px-2 py-1 text-xs">سابقه</button>
              </div>
              {openTimelineId === card.id && <ul aria-label={`خط زمانی ${card.name}`} className="space-y-1 border-t pt-2 text-xs">
                {timeline.length ? timeline.map((note) => <li key={note.id} className="rounded bg-slate-50 p-2 dark:bg-slate-800">{note.post}</li>) : <li className="text-slate-400">یادداشتی ثبت نشده است.</li>}
              </ul>}
            </article>;
          })}
          {!columnCards.length && <p className="rounded-xl border border-dashed p-4 text-center text-xs text-slate-500">کارتی در این مرحله نیست.</p>}
        </div>;
      })}
    </section>
    {!visibleCards.length && <p className="rounded-xl border border-dashed p-8 text-center text-sm text-slate-500">هنوز کارتی ثبت نشده است.</p>}
  </main>;
};
