import React, { useEffect, useState } from 'react';
import { ArrowRight, Building2, Briefcase, CalendarDays, MessageSquare, UserRound } from 'lucide-react';
import { apiClient } from '../lib/api-client';
import { Account, Contact, EspoListResponse, Opportunity } from '../types/espocrm';
import { CustomFieldValuesEditor } from '../features/deals/components/CustomFieldValuesEditor';
import { DealCreateModal } from '../features/kanban/components/DealCreateModal';
import { SmsModal } from '../components/common/SmsModal';
import { ActivityCreateModal } from '../features/activities/components/ActivityCreateModal';
import { Task } from '../types/espocrm';
import { ContactSurveys } from '../features/contacts/ContactSurveys';
import { ContactIdentityEditor } from '../features/contacts/ContactIdentityEditor';
import { RecordHistory } from '../features/history/RecordHistory';
import { ContactBirthdaySmsSettings } from '../features/contacts/ContactBirthdaySmsSettings';

type Entity = 'Contact' | 'Account';
type RecordData = Contact | Account;
type Activity = { id: string; name: string; dateStart?: string; status?: string; type?: 'Task' | 'Call' | 'Meeting' };
type NoteItem = { id: string; post?: string; name?: string; createdAt?: string; parentId?: string; parentType?: string; attachmentsIds?: string[] };
type CareCard = { id: string; name: string; status: string; priority?: string };
type TimelineTab = 'all' | 'activities' | 'notes' | 'attachments' | 'history';
const timelineTabs: Array<{ id: TimelineTab; label: string }> = [
  { id: 'all', label: 'همه' },
  { id: 'activities', label: 'فعالیت‌ها' },
  { id: 'notes', label: 'یادداشت‌ها' },
  { id: 'attachments', label: 'پیوست‌ها' },
  { id: 'history', label: 'سابقه' },
];
type Props = { entity: Entity; recordId: string; onBack: () => void; onOpenContact?: (id: string) => void; onCreateDeal?: (id: string) => void };
const listUrl = (entity: string, attribute: string, value: string) => `/${entity}?maxSize=100&where[0][type]=equals&where[0][attribute]=${attribute}&where[0][value]=${encodeURIComponent(value)}`;

export const EntityProfilePage: React.FC<Props> = ({ entity, recordId, onBack, onOpenContact, onCreateDeal }) => {
  const [record, setRecord] = useState<RecordData | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [deals, setDeals] = useState<Opportunity[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [attachments, setAttachments] = useState<Array<{ id: string; name?: string }>>([]);
  const [activeTab, setActiveTab] = useState<TimelineTab>('all');
  const [careCards, setCareCards] = useState<CareCard[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [showDealModal, setShowDealModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [showSmsModal, setShowSmsModal] = useState(false);
  const [showEmployeePicker, setShowEmployeePicker] = useState(false);
  const [personalReservationLink, setPersonalReservationLink] = useState('');
  const [availableContacts, setAvailableContacts] = useState<Contact[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true); setError('');
    const relation = entity === 'Account' ? 'accountId' : 'contactId';
    void Promise.all([
      apiClient.get<RecordData>(`/${entity}/${encodeURIComponent(recordId)}`),
      entity === 'Account' ? apiClient.get<EspoListResponse<Contact>>(listUrl('Contact', 'accountId', recordId)).catch(() => ({ list: [] })) : Promise.resolve({ list: [] }),
      apiClient.get<EspoListResponse<Opportunity>>(listUrl('Opportunity', relation, recordId)).catch(() => ({ list: [] })),
      apiClient.get<EspoListResponse<Activity>>(listUrl('Task', 'parentId', recordId)).catch(() => ({ list: [] })),
      apiClient.get<EspoListResponse<NoteItem>>(listUrl('Note', 'parentId', recordId)).catch(() => ({ list: [] })),
      apiClient.get<EspoListResponse<{ id: string; name?: string }>>(listUrl('Attachment', 'parentId', recordId)).catch(() => ({ list: [] })),
      apiClient.get<EspoListResponse<CareCard>>(listUrl('BidarCareCard', entity === 'Account' ? 'accountId' : 'contactId', recordId)).catch(() => ({ list: [] })),
    ]).then(([entityRecord, contactList, dealList, activityList, noteList, attachmentList, cardList]) => {
      if (!alive) return;
      setRecord(entityRecord);
      setContacts(contactList.list || []);
      const openDeals = (dealList.list || []).filter((deal) => !['Closed Won', 'Closed Lost'].includes(deal.stage || ''));
      setDeals(openDeals);
      setActivities(activityList.list || []);
      setNotes(noteList.list || []);
      setAttachments(attachmentList.list || []);
      setCareCards((cardList.list || []).filter((card) => card.status !== 'Closed'));
      // Aggregate interactions across all linked deals (timeline across deals).
      if (openDeals.length) {
        void Promise.all(openDeals.map((deal) => apiClient.get<EspoListResponse<Activity>>(listUrl('Task', 'parentId', deal.id)).catch(() => ({ list: [] as Activity[] })))).then((perDeal) => {
          if (!alive) return;
          const seen = new Set((activityList.list || []).map((a) => a.id));
          const extra = perDeal.flatMap((r) => r.list || []).filter((a) => !seen.has(a.id));
          if (extra.length) setActivities((current) => [...current, ...extra]);
        });
        void Promise.all(openDeals.map((deal) => apiClient.get<EspoListResponse<NoteItem>>(listUrl('Note', 'parentId', deal.id)).catch(() => ({ list: [] as NoteItem[] })))).then((perDeal) => {
          if (!alive) return;
          const seen = new Set((noteList.list || []).map((n) => n.id));
          const extra = perDeal.flatMap((r) => r.list || []).filter((n) => !seen.has(n.id));
          if (extra.length) setNotes((current) => [...current, ...extra]);
        });
      }
    }).catch((cause: unknown) => {
      if (alive) setError(cause instanceof Error ? cause.message : 'دریافت پرونده ناموفق بود');
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [entity, recordId]);

  const title = record?.name || (entity === 'Contact' ? `${(record as Contact | null)?.firstName || ''} ${(record as Contact | null)?.lastName || ''}`.trim() : '');
  const openEmployeePicker = async () => {
    try { const response = await apiClient.get<EspoListResponse<Contact>>('/Contact?maxSize=200'); setAvailableContacts(response.list || []); setShowEmployeePicker(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'دریافت اشخاص ناموفق بود'); }
  };
  const addEmployee = async () => {
    if (!selectedEmployeeId) return;
    try {
      await apiClient.put(`/Contact/${selectedEmployeeId}`, { accountId: recordId });
      const contact = availableContacts.find((item) => item.id === selectedEmployeeId);
      if (contact) setContacts((current) => current.some((item) => item.id === contact.id) ? current : [...current, contact]);
      setShowEmployeePicker(false); setSelectedEmployeeId('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'افزودن کارمند ناموفق بود'); }
  };
  const createPersonalReservationLink = async () => {
    try {
      const result = await apiClient.post<{ url: string }>(`/Contact/${encodeURIComponent(recordId)}/reservationLink`, {});
      setPersonalReservationLink(result.url);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ساخت پیوند رزرو اختصاصی ناموفق بود'); }
  };
  if (loading) return <div className="p-8 text-center text-sm text-slate-500">در حال دریافت پرونده…</div>;
  if (error) return <div role="alert" className="m-4 rounded-lg bg-rose-50 p-4 text-rose-700">{error}</div>;
  if (!record) return <div role="alert" className="m-4 rounded-lg bg-slate-100 p-4">پرونده پیدا نشد.</div>;

  return <main className="space-y-5 p-4" dir="rtl">
    <header className="flex items-center gap-3"><button type="button" aria-label="بازگشت" onClick={onBack} className="rounded-lg border p-2"><ArrowRight size={18} /></button><div className="rounded-xl bg-emerald-100 p-3 text-emerald-700">{entity === 'Account' ? <Building2 /> : <UserRound />}</div><div className="flex-1"><h1 className="text-xl font-bold">{title}</h1><p className="text-sm text-slate-500">{entity === 'Account' ? 'پرونده شرکت' : 'پرونده شخص'}</p></div>{entity === 'Contact' && (record as Contact).phoneNumber && <button type="button" title="ارسال پیامک" aria-label="ارسال پیامک" onClick={() => setShowSmsModal(true)} className="rounded-lg border p-2" ><MessageSquare size={18} /></button>}{entity === 'Contact' && <button type="button" onClick={() => void createPersonalReservationLink()} className="rounded-lg border px-3 py-2 text-sm">لینک رزرو اختصاصی</button>}<button type="button" onClick={() => setShowDealModal(true)} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white">+ معامله جدید</button></header>
    {personalReservationLink && <p role="status" className="text-sm">پیوند رزرو اختصاصی: <a className="text-emerald-700 underline" href={personalReservationLink}>{personalReservationLink}</a></p>}
    <div className="grid gap-4 lg:grid-cols-2">
      <CustomFieldValuesEditor entityType={entity} recordId={recordId} />
      {entity === 'Contact' && <ContactIdentityEditor contactId={recordId} initial={record as Contact} />}
      <section className="rounded-xl border p-4"><div className="mb-3 flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-bold"><Briefcase size={18} />معاملات جاری</h2>{entity === 'Account' && <span className="text-xs text-emerald-700">همه معاملات</span>}</div>{deals.length ? <ul className="divide-y">{deals.map((deal) => <li key={deal.id} className="flex justify-between py-3 text-sm"><span>{deal.name}</span><span className="text-slate-500">{deal.stage}</span></li>)}</ul> : <p className="text-sm text-slate-500">معاملهٔ جاری ثبت نشده است.</p>}</section>
      {entity === 'Account' && <section className="rounded-xl border p-4"><div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><UserRound size={18} />کارمندان</h2><button type="button" onClick={() => void openEmployeePicker()} className="rounded border px-2 py-1 text-xs">+ افزودن کارمند</button></div>{contacts.length ? <ul className="divide-y">{contacts.map((contact) => <li key={contact.id} className="py-3"><button type="button" onClick={() => onOpenContact?.(contact.id)} className="text-sm text-emerald-700 hover:underline">{contact.name || `${contact.firstName || ''} ${contact.lastName || ''}`}</button></li>)}</ul> : <p className="text-sm text-slate-500">شخصی به این شرکت متصل نیست.</p>}{showEmployeePicker && <div role="dialog" aria-label="افزودن کارمند" className="mt-3 space-y-2 rounded-lg border p-3"><label className="block space-y-1 text-xs">انتخاب شخص<select aria-label="انتخاب شخص" value={selectedEmployeeId} onChange={(event) => setSelectedEmployeeId(event.target.value)} className="w-full rounded border p-2"><option value="">انتخاب کنید</option>{availableContacts.filter((item) => !contacts.some((linked) => linked.id === item.id)).map((contact) => <option key={contact.id} value={contact.id}>{contact.name || `${contact.firstName || ''} ${contact.lastName || ''}`}</option>)}</select></label><div className="flex gap-2"><button type="button" onClick={() => void addEmployee()} disabled={!selectedEmployeeId} className="rounded bg-emerald-600 px-3 py-1.5 text-xs text-white disabled:opacity-50">افزودن به شرکت</button><button type="button" onClick={() => setShowEmployeePicker(false)} className="rounded border px-3 py-1.5 text-xs">انصراف</button></div></div>}</section>}
      {entity === 'Account' && <section className="rounded-xl border p-4"><div className="mb-3 flex items-center justify-between gap-2"><h2 className="mb-3 font-bold">کارت‌های جاری</h2><div className="flex items-center gap-2"><span className="text-xs text-emerald-700">همه کارت‌ها</span><button type="button" aria-label="افزودن کارت" onClick={() => {}} className="rounded border px-2 py-1 text-xs">+</button></div></div>{careCards.length ? <ul className="divide-y">{careCards.map((card) => <li key={card.id} className="flex justify-between py-3 text-sm"><span>{card.name}</span><span className="text-slate-500">{card.priority || card.status}</span></li>)}</ul> : <p className="text-sm text-slate-500">کارت جاری ثبت نشده است.</p>}</section>}
      <section aria-label="خط زمانی" className="rounded-xl border p-4 lg:col-span-2"><div className="mb-3 flex flex-wrap items-center gap-2" role="tablist" aria-label="تب‌های خط زمانی">{timelineTabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} className={`rounded-full border px-3 py-1 text-xs ${activeTab === tab.id ? 'bg-emerald-600 text-white' : ''}`}>{tab.label}</button>)}<span className="ms-auto text-xs text-emerald-700">بزرگتر ببین و فیلتر کن</span></div>
        {(activeTab === 'all' || activeTab === 'activities') && <div>{activities.length ? <ul className="divide-y">{activities.map((activity) => <li key={activity.id} className="flex justify-between py-2 text-sm"><span>{activity.name}</span><span className="text-slate-500">{activity.dateStart || activity.status}</span></li>)}</ul> : activeTab === 'activities' ? <p className="text-sm text-slate-500">فعالیتی برای نمایش وجود ندارد.</p> : null}</div>}
        {(activeTab === 'all' || activeTab === 'notes') && <div>{notes.length ? <ul className="divide-y">{notes.map((note) => <li key={note.id} className="py-2 text-sm">{note.post || note.name}</li>)}</ul> : activeTab === 'notes' ? <p className="text-sm text-slate-500">یادداشتی برای نمایش وجود ندارد.</p> : null}</div>}
        {(activeTab === 'all' || activeTab === 'attachments') && <div>{attachments.length ? <ul className="divide-y">{attachments.map((a) => <li key={a.id} className="py-2 text-sm">{a.name || a.id}</li>)}</ul> : activeTab === 'attachments' ? <p className="text-sm text-slate-500">پیوستی برای نمایش وجود ندارد.</p> : null}</div>}
        {activeTab === 'history' && <RecordHistory entityType={entity} recordId={recordId} />}
      </section>
      <section className="rounded-xl border p-4"><div className="mb-3 flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-bold"><CalendarDays size={18} />فعالیت‌های برنامه‌ریزی‌شده</h2><button type="button" onClick={() => setShowActivityModal(true)} className="rounded-lg border px-3 py-1.5 text-xs">افزودن فعالیت جدید</button></div>{activities.length ? <ul className="divide-y">{activities.map((activity) => <li key={activity.id} className="flex justify-between py-3 text-sm"><span>{activity.name}</span><span className="text-slate-500">{activity.dateStart || activity.status}</span></li>)}</ul> : <p className="text-sm text-slate-500">فعالیتی برای نمایش وجود ندارد.</p>}</section>
      {entity === 'Contact' && <ContactBirthdaySmsSettings contactId={recordId} birthDate={(record as Contact).birthDate} templateId={(record as Contact).birthdaySmsTemplateId} lastSentDate={(record as Contact).birthdaySmsLastSentDate} />}
      {entity === 'Contact' && <ContactSurveys contact={{ ...(record as Contact), id: recordId, name: title }} />}
    </div>
    <DealCreateModal isOpen={showDealModal} onClose={() => setShowDealModal(false)} initialContactId={entity === 'Contact' ? recordId : undefined} initialAccountId={entity === 'Account' ? recordId : undefined} onSuccess={(deal) => { setShowDealModal(false); if (deal.id) onCreateDeal?.(deal.id); }} />
    <ActivityCreateModal isOpen={showActivityModal} onClose={() => setShowActivityModal(false)} initialData={{ parentId: recordId, parentType: entity }} onSuccess={(created: Task) => { setActivities((current) => [{ id: created.id, name: created.name, dateStart: created.dateEnd, status: created.status }, ...current]); setShowActivityModal(false); }} />
    {entity === 'Contact' && <SmsModal isOpen={showSmsModal} onClose={() => setShowSmsModal(false)} recipientPhone={(record as Contact).phoneNumber} recipientName={title} />}
  </main>;
};
