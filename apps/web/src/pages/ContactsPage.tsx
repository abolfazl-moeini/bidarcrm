/**
 * BidarCRM - ContactsPage Component
 *
 * Full contacts directory page with Didar-inspired tab navigation (اشخاص / شرکت‌ها),
 * customer groups filter chips (GAP-05), Persian CSV export, direct SMS dispatch,
 * and quick contact/account creation dialogs.
 */

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Plus,
  RefreshCw,
  AlertCircle,
  Building2,
  Download,
  Tag,
} from 'lucide-react';
import { apiClient } from '../lib/api-client';
import { downloadCsvBlob } from '../lib/url';
import { queryKeys } from '../lib/query-keys';
import { Contact, EspoListResponse } from '../types/espocrm';
import { toPersianDigits } from '../lib/currency';
import { ContactsTable } from '../features/contacts/components/ContactsTable';
import { useCustomerGroups } from '../features/contacts/useCustomerGroups';
import { ContactQuickCreateModal } from '../features/contacts/components/ContactQuickCreateModal';
import { AccountCreateModal } from '../features/contacts/components/AccountCreateModal';
import { SmsModal } from '../components/common/SmsModal';
import { SavedFiltersPanel } from '../features/saved-filters/SavedFiltersPanel';
import { matchesSavedWhere, SavedWhere } from '../features/saved-filters/matchesSavedWhere';
import { useAuth } from '../features/auth/hooks/useAuth';

const CUSTOMER_GROUPS = [
  { id: '', label: 'همه مخاطبان' },
  { id: 'VIP', label: 'ویژه (VIP)' },
  { id: 'Reseller', label: 'نمایندگان' },
  { id: 'Loyal', label: 'وفادار' },
  { id: 'Exhibition', label: 'نمایشگاهی' },
  { id: 'FirstPurchase', label: 'خرید اول' },
];

export const ContactsPage: React.FC<{ onSelectContact?: (id: string) => void }> = ({ onSelectContact }) => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [ownerFilter, setOwnerFilter] = useState<'mine' | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('');
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [savedWhere, setSavedWhere] = useState<SavedWhere>();
  const [savedColumns, setSavedColumns] = useState<string[]>();

  // SMS Modal State
  const [smsTarget, setSmsTarget] = useState<{ phone: string; name: string; recipients?: Array<{ phoneNumber: string; contactName?: string; accountName?: string }> } | null>(null);
  const [bulkError, setBulkError] = useState('');
  const [mergeIds, setMergeIds] = useState<string[]>([]);
  const [mergePrimaryId, setMergePrimaryId] = useState('');
  const [merging, setMerging] = useState(false);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<EspoListResponse<Contact>>({
    queryKey: queryKeys.contacts.lists(),
    queryFn: () => apiClient.get<EspoListResponse<Contact>>('/Contact?maxSize=200'),
  });
  const { data: usersData } = useQuery<EspoListResponse<{ id: string; name?: string; userName?: string }>>({
    queryKey: ['contacts', 'assignment-users'], queryFn: () => apiClient.get('/User?maxSize=200&orderBy=name&order=asc'), staleTime: 5 * 60 * 1000,
  });
  const { data: teamsData } = useQuery<EspoListResponse<{ id: string; name: string }>>({
    queryKey: ['contacts', 'assignment-teams'], queryFn: () => apiClient.get('/Team?maxSize=200&orderBy=name&order=asc'), staleTime: 5 * 60 * 1000,
  });
  // §21: server-defined dynamic groups appended to the canonical filter chips.
  const { groups: dynamicGroups, colorByName: groupColors } = useCustomerGroups();
  const dynamicGroupChips = dynamicGroups.filter((group) => !CUSTOMER_GROUPS.some((canonical) => canonical.id === group.name));

  const contacts = (data?.list || []).filter((contact) => matchesSavedWhere(contact as unknown as Record<string, unknown>, savedWhere) && (ownerFilter === 'all' || contact.assignedUserId === user?.id));

  const handleCreateSuccess = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    await refetch();
  };

  const handleExportCsv = async () => {
    try {
      await downloadCsvBlob(
        '/BidarExport/Contact',
        `contacts-${new Date().toISOString().slice(0, 10)}.csv`
      );
    } catch (err) {
      console.error('Failed to export contacts CSV:', err);
    }
  };

  const handleBulkDelete = async (contactIds: string[]) => {
    if (contactIds.length === 0 || !window.confirm(`حذف ${contactIds.length} مخاطب انتخاب‌شده؟`)) return;
    setBulkError('');
    try {
      await Promise.all(contactIds.map((id) => apiClient.delete(`/Contact/${encodeURIComponent(id)}`)));
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : 'حذف گروهی مخاطبان ناموفق بود.');
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    }
  };

  const handleBulkGroupUpdate = async (contactIds: string[], group: string) => {
    setBulkError('');
    try {
      await Promise.all(contactIds.map((id) => {
        const currentGroups = (data?.list || []).find((contact) => contact.id === id)?.customerGroups || [];
        return apiClient.put(`/Contact/${encodeURIComponent(id)}`, { customerGroups: Array.from(new Set([...currentGroups, group])) });
      }));
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : 'به‌روزرسانی گروه مخاطبان ناموفق بود.');
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    }
  };

  const handleBulkAssign = async (contactIds: string[], userId: string) => {
    setBulkError('');
    try {
      await Promise.all(contactIds.map((id) => apiClient.put(`/Contact/${encodeURIComponent(id)}`, { assignedUserId: userId })));
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : 'تغییر دسته‌جمعی مسئول ناموفق بود.');
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    }
  };

  const handleBulkTeamAssign = async (contactIds: string[], teamId: string) => {
    setBulkError('');
    try {
      await Promise.all(contactIds.map((id) => {
        const currentTeams = (data?.list || []).find((contact) => contact.id === id)?.teamsIds || [];
        return apiClient.put(`/Contact/${encodeURIComponent(id)}`, { teamsIds: Array.from(new Set([...currentTeams, teamId])) });
      }));
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : 'به‌روزرسانی تیم دسترسی ناموفق بود.');
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    }
  };

  const handleBulkSms = (contactIds: string[]) => {
    const recipients = (data?.list || []).filter((contact) => contactIds.includes(contact.id) && Boolean(contact.phoneNumber?.trim())).map((contact) => ({
      phoneNumber: contact.phoneNumber!.trim(),
      contactName: contact.name || `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || 'مشتری گرامی',
      accountName: contact.accountName || '',
    }));
    if (recipients.length === 0) {
      setBulkError('برای مخاطبان انتخاب‌شده شمارهٔ موبایل ثبت نشده است.');
      return;
    }
    setSmsTarget({ phone: '', name: `${recipients.length} مخاطب`, recipients });
  };

  const handleBulkExport = async (contactIds: string[], includeActivitiesAndNotes: boolean) => {
    try {
      const include = includeActivitiesAndNotes ? '&includeActivitiesAndNotes=1' : '';
      await downloadCsvBlob(`/BidarExport/Contact?ids=${encodeURIComponent(contactIds.join(','))}${include}`, `selected-contacts-${new Date().toISOString().slice(0, 10)}.csv`);
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : 'خروجی مخاطبان انتخاب‌شده ناموفق بود.');
    }
  };

  const handleBulkMerge = (contactIds: string[]) => {
    setMergeIds(contactIds);
    setMergePrimaryId(contactIds[0] || '');
    setBulkError('');
  };

  const confirmBulkMerge = async () => {
    if (mergeIds.length < 2 || !mergePrimaryId || merging) return;
    setMerging(true);
    setBulkError('');
    try {
      await apiClient.post('/BidarContacts/merge', { primaryId: mergePrimaryId, duplicateIds: mergeIds.filter((id) => id !== mergePrimaryId) });
      setMergeIds([]);
      setMergePrimaryId('');
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts.lists() });
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : 'ادغام مخاطبان ناموفق بود.');
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 flex flex-col h-full" dir="rtl">
      {/* Header Controls - Didar Style */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                اشخاص و مخاطبان
              </h1>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-md whitespace-nowrap inline-flex items-center shrink-0">
                {toPersianDigits(contacts.length)} مخاطب
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              مدیریت و مشاهده اشخاص، اطلاعات هویتی و ارتباطات مشتریان
            </p>
          </div>
        </div>

        {/* Tab switchers + Export + Primary CTA */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* Segmented View Switcher between Contacts and Accounts */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-medium">
            <button
              type="button"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg shadow-sm cursor-pointer font-semibold"
            >
              <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>اشخاص</span>
            </button>
            <a
              href="/directory"
              className="flex items-center gap-1.5 px-3 py-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg transition"
            >
              <Users className="w-3.5 h-3.5" />
              <span>اشخاص و شرکت‌ها</span>
            </a>
            <a
              href="/accounts"
              className="flex items-center gap-1.5 px-3 py-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg transition"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>شرکت‌ها</span>
            </a>
          </div>

          {/* Persian CSV Export */}
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700/80 rounded-xl text-xs font-medium transition cursor-pointer"
            title="خروجی اکسل / CSV فارسی"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">خروجی CSV</span>
          </button>

          <button
            type="button"
            onClick={() => refetch()}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl transition cursor-pointer"
            title="به‌روزرسانی لیست"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsAccountModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-xl transition cursor-pointer"
          >
            <Building2 className="w-4 h-4" />
            <span>شرکت جدید</span>
          </button>

          <button
            type="button"
            onClick={() => setIsContactModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>مخاطب جدید</span>
          </button>
        </div>
      </div>

      {/* Customer Groups Filter Bar (GAP-05) */}
      <div role="group" aria-label="دامنه اشخاص" className="flex gap-2">
        <button type="button" aria-pressed={ownerFilter === 'mine'} onClick={() => setOwnerFilter('mine')} className={`rounded-lg border px-3 py-1.5 text-xs ${ownerFilter === 'mine' ? 'bg-emerald-600 text-white' : ''}`}>اشخاص من</button>
        <button type="button" aria-pressed={ownerFilter === 'all'} onClick={() => setOwnerFilter('all')} className={`rounded-lg border px-3 py-1.5 text-xs ${ownerFilter === 'all' ? 'bg-emerald-600 text-white' : ''}`}>همه اشخاص</button>
      </div>
      <SavedFiltersPanel entityType="Contact" onApply={(where, columns) => { setSavedWhere(where); setSavedColumns(columns); }} />
      <div
        data-testid="customer-groups-filter"
        className="flex flex-wrap items-center gap-1.5 min-h-fit overflow-visible bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 p-2.5 rounded-2xl shadow-sm"
        style={{ minHeight: 'fit-content', overflow: 'visible' }}
      >
        <Tag className="w-4 h-4 text-slate-400 mr-1 flex-shrink-0" />
        <span className="text-[11px] font-semibold text-slate-500 ml-2 whitespace-nowrap">
          فیلتر گروه:
        </span>
        {CUSTOMER_GROUPS.map((grp) => (
          <button
            key={grp.id}
            type="button"
            onClick={() => setSelectedGroup(grp.id)}
            className={`px-3 py-1 rounded-xl text-xs font-medium transition cursor-pointer whitespace-nowrap ${
              selectedGroup === grp.id
                ? 'bg-emerald-600 text-white font-semibold shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {grp.label}
          </button>
        ))}
        {dynamicGroupChips.map((grp) => (
          <button
            key={grp.id}
            type="button"
            onClick={() => setSelectedGroup(grp.name)}
            className={`px-3 py-1 rounded-xl text-xs font-medium transition cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
              selectedGroup === grp.name
                ? 'bg-emerald-600 text-white font-semibold shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {grp.color && <i aria-hidden="true" className="h-3 w-1 rounded-full" style={{ backgroundColor: grp.color }} />}
            {grp.name}
          </button>
        ))}
      </div>

      {/* Error Alert */}
      {isError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
          <span>{error instanceof Error ? error.message : 'خطا در بارگذاری لیست مخاطبان'}</span>
        </div>
      )}

      {/* Contacts Table with Real-time Search and SMS action */}
      <div className="flex-1">
        {bulkError && <p role="alert" className="mb-2 text-sm text-rose-700">{bulkError}</p>}
        <ContactsTable
          contacts={contacts}
          visibleColumns={savedColumns}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedGroup={selectedGroup}
          isLoading={isLoading}
          onSelectContact={onSelectContact}
          onBulkDelete={(ids) => void handleBulkDelete(ids)}
          onBulkGroupUpdate={(ids, group) => void handleBulkGroupUpdate(ids, group)}
          extraGroups={dynamicGroupChips.map((grp) => ({ value: grp.name, label: grp.name, color: grp.color }))}
          groupColors={groupColors}
          onBulkAssign={(ids, userId) => void handleBulkAssign(ids, userId)}
          onBulkTeamAssign={(ids, teamId) => void handleBulkTeamAssign(ids, teamId)}
          onBulkSms={handleBulkSms}
          onBulkExport={(ids, includeActivitiesAndNotes) => void handleBulkExport(ids, includeActivitiesAndNotes)}
          onBulkMerge={handleBulkMerge}
          availableUsers={(usersData?.list || []).map((user) => ({ id: user.id, name: user.name || user.userName || user.id }))}
          availableTeams={teamsData?.list || []}
          onSendSms={(contact) => {
            if (contact.phoneNumber) {
              setSmsTarget({
                phone: contact.phoneNumber,
                name: contact.name || `${contact.firstName || ''} ${contact.lastName || ''}`.trim(),
              });
            }
          }}
        />
      </div>

      {/* Quick Create Contact Modal */}
      <ContactQuickCreateModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      {/* Quick Create Account Modal */}
      <AccountCreateModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: queryKeys.accounts.lists() });
        }}
      />

      {/* Global SMS Modal */}
      {smsTarget && (
        <SmsModal
          isOpen={Boolean(smsTarget)}
          recipientPhone={smsTarget.phone}
          recipientName={smsTarget.name}
          bulkRecipients={smsTarget.recipients}
          onClose={() => setSmsTarget(null)}
        />
      )}
      {mergeIds.length > 1 && <div role="dialog" aria-modal="true" aria-labelledby="merge-contacts-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
        <section className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900">
          <div><h2 id="merge-contacts-title" className="text-lg font-bold">ادغام {toPersianDigits(mergeIds.length)} مخاطب</h2><p className="mt-1 text-sm text-slate-500">یک مخاطب را برای نگهداری انتخاب کنید. معاملات، فعالیت‌ها و یادداشت‌های مرتبط منتقل می‌شوند.</p></div>
          <fieldset className="space-y-2"><legend className="text-sm font-semibold">مخاطب اصلی</legend>{mergeIds.map((id) => { const contact = data?.list.find((item) => item.id === id); return <label key={id} className="flex items-center gap-2 rounded-lg border p-3 text-sm"><input type="radio" name="mergePrimary" value={id} checked={mergePrimaryId === id} onChange={() => setMergePrimaryId(id)} /><span>{contact?.name || `${contact?.firstName || ''} ${contact?.lastName || ''}`.trim() || id}</span></label>; })}</fieldset>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => { setMergeIds([]); setMergePrimaryId(''); }} className="rounded-lg border px-4 py-2 text-sm">لغو</button><button type="button" disabled={!mergePrimaryId || merging} onClick={() => void confirmBulkMerge()} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{merging ? 'در حال ادغام…' : 'تأیید ادغام'}</button></div>
        </section>
      </div>}
    </div>
  );
};

export default ContactsPage;
