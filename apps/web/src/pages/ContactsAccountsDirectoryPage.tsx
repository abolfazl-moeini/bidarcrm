import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Users, Pin } from 'lucide-react';
import { apiClient } from '../lib/api-client';
import { queryKeys } from '../lib/query-keys';
import { Account, Contact, EspoListResponse } from '../types/espocrm';
import { ContactsTable } from '../features/contacts/components/ContactsTable';
import { useCustomerGroups } from '../features/contacts/useCustomerGroups';
import { formatIranPhone } from '../lib/iran-format';
import { isItemPinned, togglePinItem } from '../lib/pinned';
import { SmsModal } from '../components/common/SmsModal';
import { downloadCsvBlob } from '../lib/url';
import { SavedFiltersPanel } from '../features/saved-filters/SavedFiltersPanel';
import { matchesSavedWhere, SavedWhere } from '../features/saved-filters/matchesSavedWhere';

type BulkSmsRecipient = { phoneNumber: string; contactName?: string; accountName?: string };

export const ContactsAccountsDirectoryPage: React.FC<{
  onSelectContact?: (id: string) => void;
  onSelectAccount?: (id: string) => void;
}> = ({ onSelectContact, onSelectAccount }) => {
  const queryClient = useQueryClient();
  const [accountSearch, setAccountSearch] = useState('');
  const [contactSearch, setContactSearch] = useState('');
  const [, setPinRevision] = useState(0);
  const [smsRecipients, setSmsRecipients] = useState<BulkSmsRecipient[] | null>(null);
  const [bulkError, setBulkError] = useState('');
  const [mergeIds, setMergeIds] = useState<string[]>([]);
  const [mergePrimaryId, setMergePrimaryId] = useState('');
  const [savedWhere, setSavedWhere] = useState<SavedWhere>();
  const [savedColumns, setSavedColumns] = useState<string[]>();
  const [selectedGroup, setSelectedGroup] = useState('');
  // §21: server-defined dynamic groups appended to the canonical directory filter.
  const { groups: dynamicGroups, colorByName: groupColors } = useCustomerGroups();
  const dynamicGroupChips = dynamicGroups.filter(
    (group) => !['VIP', 'Reseller', 'Loyal', 'Exhibition', 'FirstPurchase'].includes(group.name),
  );
  const { data: contactsData, isLoading: contactsLoading } = useQuery<EspoListResponse<Contact>>({
    queryKey: queryKeys.contacts.lists(), queryFn: () => apiClient.get('/Contact?maxSize=200'),
  });
  const { data: accountsData, isLoading: accountsLoading } = useQuery<EspoListResponse<Account>>({
    queryKey: queryKeys.accounts.lists(), queryFn: () => apiClient.get('/Account?maxSize=200'),
  });
  const { data: usersData } = useQuery<EspoListResponse<{ id: string; name?: string; userName?: string }>>({
    queryKey: ['contacts', 'assignment-users'], queryFn: () => apiClient.get('/User?maxSize=200&orderBy=name&order=asc'), staleTime: 5 * 60 * 1000,
  });
  const { data: teamsData } = useQuery<EspoListResponse<{ id: string; name: string }>>({
    queryKey: ['contacts', 'assignment-teams'], queryFn: () => apiClient.get('/Team?maxSize=200&orderBy=name&order=asc'), staleTime: 5 * 60 * 1000,
  });
  const accounts = useMemo(() => (accountsData?.list || []).filter((account) => {
    const term = accountSearch.trim().toLowerCase();
    return !term || [account.name, account.phoneNumber, account.emailAddress, account.industry].some((value) => value?.toLowerCase().includes(term));
  }), [accountsData, accountSearch]);
  const filteredContacts = useMemo(() => (contactsData?.list || []).filter((contact) =>
    (!selectedGroup || contact.customerGroups?.includes(selectedGroup)) &&
    matchesSavedWhere(contact as unknown as Record<string, unknown>, savedWhere)), [contactsData, selectedGroup, savedWhere]);

  const bulkDelete = async (ids: string[]) => {
    if (!ids.length || !window.confirm(`حذف ${ids.length} مخاطب انتخاب‌شده؟`)) return;
    setBulkError('');
    try {
      await Promise.all(ids.map((id) => apiClient.delete(`/Contact/${encodeURIComponent(id)}`)));
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    } catch (error) {
      setBulkError(error instanceof Error ? error.message : 'حذف گروهی مخاطبان ناموفق بود.');
    }
  };
  const bulkGroup = async (ids: string[], group: string) => {
    setBulkError('');
    try {
      await Promise.all(ids.map((id) => {
        const groups = (contactsData?.list || []).find((contact) => contact.id === id)?.customerGroups || [];
        return apiClient.put(`/Contact/${encodeURIComponent(id)}`, { customerGroups: Array.from(new Set([...groups, group])) });
      }));
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    } catch (error) {
      setBulkError(error instanceof Error ? error.message : 'به‌روزرسانی گروه مخاطبان ناموفق بود.');
    }
  };
  const bulkAssign = async (ids: string[], userId: string) => {
    setBulkError('');
    try {
      await Promise.all(ids.map((id) => apiClient.put(`/Contact/${encodeURIComponent(id)}`, { assignedUserId: userId })));
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    } catch (error) {
      setBulkError(error instanceof Error ? error.message : 'تغییر دسته‌جمعی مسئول ناموفق بود.');
    }
  };
  const bulkTeamAssign = async (ids: string[], teamId: string) => {
    setBulkError('');
    try {
      await Promise.all(ids.map((id) => {
        const current = (contactsData?.list || []).find((contact) => contact.id === id)?.teamsIds || [];
        return apiClient.put(`/Contact/${encodeURIComponent(id)}`, { teamsIds: Array.from(new Set([...current, teamId])) });
      }));
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    } catch (error) {
      setBulkError(error instanceof Error ? error.message : 'به‌روزرسانی تیم دسترسی ناموفق بود.');
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    }
  };
  const bulkSms = (ids: string[]) => {
    const recipients = (contactsData?.list || []).filter((contact) => ids.includes(contact.id) && Boolean(contact.phoneNumber?.trim())).map((contact) => ({
      phoneNumber: contact.phoneNumber!.trim(), contactName: contact.name || `${contact.firstName || ''} ${contact.lastName || ''}`.trim(), accountName: contact.accountName || '',
    }));
    if (!recipients.length) { setBulkError('برای مخاطبان انتخاب‌شده شمارهٔ موبایل ثبت نشده است.'); return; }
    setSmsRecipients(recipients);
  };
  const bulkExport = async (ids: string[], includeActivitiesAndNotes: boolean) => {
    try {
      const include = includeActivitiesAndNotes ? '&includeActivitiesAndNotes=1' : '';
      await downloadCsvBlob(`/BidarExport/Contact?ids=${encodeURIComponent(ids.join(','))}${include}`, `selected-contacts-${new Date().toISOString().slice(0, 10)}.csv`);
    } catch (error) {
      setBulkError(error instanceof Error ? error.message : 'خروجی مخاطبان انتخاب‌شده ناموفق بود.');
    }
  };
  const mergeContacts = async () => {
    if (!mergePrimaryId || mergeIds.length < 2) return;
    try {
      await apiClient.post('/BidarContacts/merge', { primaryId: mergePrimaryId, duplicateIds: mergeIds.filter((id) => id !== mergePrimaryId) });
      setMergeIds([]);
      setMergePrimaryId('');
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    } catch (error) {
      setBulkError(error instanceof Error ? error.message : 'ادغام مخاطبان ناموفق بود.');
    }
  };

  return <main className="space-y-5" dir="rtl">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 dark:bg-slate-900">
      <div><h1 className="text-xl font-bold">اشخاص و شرکت‌ها</h1><p className="mt-1 text-xs text-slate-500">فهرست یکپارچهٔ مشتریان و سازمان‌ها</p></div>
      <nav aria-label="نوع فهرست" className="flex rounded-xl bg-slate-100 p-1 text-xs dark:bg-slate-800">
        <a href="/contacts" className="rounded-lg px-3 py-2">اشخاص</a>
        <a href="/directory" aria-current="page" className="rounded-lg bg-white px-3 py-2 font-semibold shadow dark:bg-slate-900">اشخاص و شرکت‌ها</a>
        <a href="/accounts" className="rounded-lg px-3 py-2">شرکت‌ها</a>
      </nav>
    </header>
    <section aria-label="فهرست اشخاص" className="space-y-3 rounded-2xl border bg-white p-4 dark:bg-slate-900">
      <h2 className="flex items-center gap-2 font-semibold"><Users size={17} />اشخاص</h2>
      <aside aria-label="فیلتر اشخاص" className="space-y-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
        <div role="group" aria-label="گروه‌بندی مخاطبان" className="flex flex-wrap gap-2 text-xs"><button type="button" aria-pressed={!selectedGroup} onClick={() => setSelectedGroup('')} className={`rounded border px-3 py-1.5 ${!selectedGroup ? 'bg-emerald-600 text-white' : ''}`}>همه گروه‌ها</button>{[['VIP','ویژه (VIP)'],['Reseller','نمایندگان'],['Loyal','وفادار'],['Exhibition','نمایشگاهی'],['FirstPurchase','خرید اول']].map(([value,label]) => <button key={value} type="button" aria-pressed={selectedGroup === value} onClick={() => setSelectedGroup(value)} className={`rounded border px-3 py-1.5 ${selectedGroup === value ? 'bg-emerald-600 text-white' : ''}`}>{label}</button>)}{dynamicGroupChips.map((group) => <button key={group.id} type="button" aria-pressed={selectedGroup === group.name} onClick={() => setSelectedGroup(group.name)} className={`rounded border px-3 py-1.5 inline-flex items-center gap-1 ${selectedGroup === group.name ? 'bg-emerald-600 text-white' : ''}`}>{group.color && <i aria-hidden="true" className="h-3 w-1 rounded-full" style={{ backgroundColor: group.color }} />}{group.name}</button>)}</div>
        <SavedFiltersPanel entityType="Contact" onApply={(where, columns) => { setSavedWhere(where); setSavedColumns(columns); }} />
      </aside>
      {bulkError && <p role="alert" className="text-sm text-rose-700">{bulkError}</p>}
      <ContactsTable contacts={filteredContacts} searchQuery={contactSearch} onSearchChange={setContactSearch} selectedGroup={selectedGroup} visibleColumns={savedColumns} isLoading={contactsLoading} onSelectContact={onSelectContact}
        extraGroups={dynamicGroupChips.map((grp) => ({ value: grp.name, label: grp.name, color: grp.color }))}
        groupColors={groupColors}
        onBulkDelete={(ids) => void bulkDelete(ids)} onBulkGroupUpdate={(ids, group) => void bulkGroup(ids, group)} onBulkAssign={(ids, userId) => void bulkAssign(ids, userId)} onBulkTeamAssign={(ids, teamId) => void bulkTeamAssign(ids, teamId)} onBulkSms={bulkSms} onBulkExport={(ids, includeActivitiesAndNotes) => void bulkExport(ids, includeActivitiesAndNotes)} onBulkMerge={(ids) => { setMergeIds(ids); setMergePrimaryId(ids[0] || ''); }}
        availableUsers={(usersData?.list || []).map((user) => ({ id: user.id, name: user.name || user.userName || user.id }))} availableTeams={teamsData?.list || []} />
    </section>
    <section aria-label="فهرست شرکت‌ها" className="space-y-3 rounded-2xl border bg-white p-4 dark:bg-slate-900">
      <h2 className="flex items-center gap-2 font-semibold"><Building2 size={17} />شرکت‌ها</h2>
      <input aria-label="جستجو در شرکت‌های فهرست یکپارچه" value={accountSearch} onChange={(event) => setAccountSearch(event.target.value)} placeholder="جستجو در شرکت‌ها" className="w-full max-w-md rounded-lg border p-2 text-sm" />
      {accountsLoading ? <p role="status" className="text-sm text-slate-500">در حال بارگذاری شرکت‌ها…</p> : accounts.length ? <ul className="divide-y rounded-lg border">{accounts.map((account) => {
        const pinned = isItemPinned(account.id);
        return <li key={account.id} className="flex items-center justify-between gap-3 p-3">
          <button type="button" onClick={() => onSelectAccount?.(account.id)} className="min-w-0 flex-1 text-right">
            <span className="block truncate text-sm font-semibold">{account.name}</span>
            <span className="block text-xs text-slate-500" dir="ltr">{formatIranPhone(account.phoneNumber || '') || account.emailAddress || account.industry || '—'}</span>
          </button>
          <button type="button" aria-label={`${pinned ? 'برداشتن سنجاق' : 'سنجاق کردن'} ${account.name}`} onClick={() => { togglePinItem({ id: account.id, type: 'account', title: account.name, subtitle: account.industry, url: `/accounts/${account.id}` }); setPinRevision((revision) => revision + 1); }} className={pinned ? 'rounded-lg bg-amber-100 p-2 text-amber-700' : 'rounded-lg p-2 text-slate-400'}><Pin size={15} fill={pinned ? 'currentColor' : 'none'} /></button>
        </li>;
      })}</ul> : <p className="py-5 text-center text-sm text-slate-500">شرکتی برای نمایش پیدا نشد.</p>}
    </section>
    {smsRecipients && <SmsModal isOpen recipientPhone="" recipientName={`${smsRecipients.length} مخاطب`} bulkRecipients={smsRecipients} onClose={() => setSmsRecipients(null)} />}
    {mergeIds.length > 1 && <div role="dialog" aria-modal="true" aria-labelledby="directory-merge-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><section className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900"><div><h2 id="directory-merge-title" className="text-lg font-bold">ادغام {mergeIds.length} مخاطب</h2><p className="mt-1 text-sm text-slate-500">یک مخاطب را برای نگهداری انتخاب کنید؛ روابط معاملات، فعالیت‌ها و یادداشت‌ها به آن منتقل می‌شوند.</p></div><fieldset className="space-y-2"><legend className="text-sm font-semibold">مخاطب اصلی</legend>{mergeIds.map((id) => { const contact = contactsData?.list.find((item) => item.id === id); return <label key={id} className="flex items-center gap-2 rounded-lg border p-3 text-sm"><input type="radio" name="directoryMergePrimary" checked={mergePrimaryId === id} onChange={() => setMergePrimaryId(id)} /><span>{contact?.name || `${contact?.firstName || ''} ${contact?.lastName || ''}`.trim() || id}</span></label>; })}</fieldset><div className="flex justify-end gap-2"><button type="button" onClick={() => { setMergeIds([]); setMergePrimaryId(''); }} className="rounded-lg border px-4 py-2 text-sm">لغو</button><button type="button" disabled={!mergePrimaryId} onClick={() => void mergeContacts()} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">تأیید ادغام</button></div></section></div>}
  </main>;
};
