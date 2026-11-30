/**
 * BidarCRM - ContactsTable Component
 *
 * Renders an accessible, searchable, and responsive table of contacts/people.
 * Employs Didar-inspired clean data grid styling, light/dark mode adaptation,
 * direct communication links (tel:, mailto:), customer group chips (GAP-05),
 * Iranian fields (nationalCode), and quick SMS dispatch action.
 */

import React, { useMemo, useState } from 'react';
import {
  User,
  Building2,
  Phone,
  Mail,
  Calendar,
  Search,
  X,
  MessageSquare,
  Pin,
} from 'lucide-react';
import { Contact } from '../../../types/espocrm';
import { formatJalaliDate } from '../../../lib/jalali';
import { toPersianDigits, formatIranPhone } from '../../../lib/iran-format';
import { isItemPinned, togglePinItem } from '../../../lib/pinned';

export interface ContactsTableProps {
  contacts: (Contact & { customerGroups?: string[]; nationalCode?: string })[];
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  selectedGroup?: string;
  isLoading?: boolean;
  onSelectContact?: (contactId: string) => void;
  onSendSms?: (contact: Contact) => void;
  className?: string;
  visibleColumns?: string[];
  onBulkDelete?: (contactIds: string[]) => void;
  onBulkGroupUpdate?: (contactIds: string[], group: string) => void;
  /** Server-defined (§21) dynamic groups offered in the bulk selector. */
  extraGroups?: Array<{ value: string; label: string; color?: string }>;
  /** Dynamic group name → color for color bars on cards and chips. */
  groupColors?: Record<string, string>;
  onBulkAssign?: (contactIds: string[], userId: string) => void;
  availableUsers?: Array<{ id: string; name: string }>;
  onBulkTeamAssign?: (contactIds: string[], teamId: string) => void;
  availableTeams?: Array<{ id: string; name: string }>;
  onBulkSms?: (contactIds: string[]) => void;
  onBulkExport?: (contactIds: string[], includeActivitiesAndNotes: boolean) => void;
  onBulkMerge?: (contactIds: string[]) => void;
}

const GROUP_LABELS: Record<string, string> = {
  VIP: 'ویژه (VIP)',
  Reseller: 'نماینده',
  Loyal: 'وفادار',
  Exhibition: 'نمایشگاهی',
  FirstPurchase: 'خرید اول',
};
const tehranDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' });

export const ContactsTable: React.FC<ContactsTableProps> = ({
  contacts,
  searchQuery = '',
  onSearchChange,
  selectedGroup = '',
  isLoading = false,
  onSelectContact,
  onSendSms,
  className = '',
  visibleColumns,
  onBulkDelete,
  onBulkGroupUpdate,
  extraGroups = [],
  groupColors = {},
  onBulkAssign,
  availableUsers = [],
  onBulkTeamAssign,
  availableTeams = [],
  onBulkSms,
  onBulkExport,
  onBulkMerge,
}) => {
  const visible = (field: string) => !visibleColumns || visibleColumns.includes(field);
  const hasBulkActions = Boolean(onBulkDelete || onBulkGroupUpdate || onBulkAssign || onBulkSms || onBulkExport || onBulkMerge || onBulkTeamAssign);
  const emptyStateColumnCount = 2 + Number(hasBulkActions) + Number(visible('accountName')) + Number(visible('phoneNumber')) + Number(visible('emailAddress')) + Number(visible('nationalCode')) + Number(visible('createdAt'));
  const [pinRevision, setPinRevision] = useState(0);
  const [selectedLetter, setSelectedLetter] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkGroup, setBulkGroup] = useState('');
  const [bulkAssignee, setBulkAssignee] = useState('');
  const [bulkTeam, setBulkTeam] = useState('');
  const [includeActivitiesAndNotes, setIncludeActivitiesAndNotes] = useState(false);
  const filteredContacts = useMemo(() => {
    let list = contacts;

    // Filter by customerGroup if set
    if (selectedGroup) {
      list = list.filter((c) => c.customerGroups?.includes(selectedGroup));
    }
    if (pinnedOnly) list = list.filter((contact) => isItemPinned(contact.id));

    const q = searchQuery.trim().toLowerCase();
    return list.filter((c) => {
      const rawName = (c.name || `${c.firstName || ''} ${c.lastName || ''}`).trim();
      const name = rawName.toLowerCase();
      const phone = c.phoneNumber?.toLowerCase() || '';
      const email = c.emailAddress?.toLowerCase() || '';
      const account = c.accountName?.toLowerCase() || '';
      const natCode = c.nationalCode || '';
      return (!selectedLetter || rawName.startsWith(selectedLetter)) && (!q || (
        name.includes(q) ||
        phone.includes(q) ||
        email.includes(q) ||
        account.includes(q) ||
        natCode.includes(q)
      ));
    });
  }, [contacts, searchQuery, selectedGroup, selectedLetter, pinnedOnly, pinRevision]);

  return (
    <div className={`space-y-4 ${className}`} dir="rtl">
      {(onBulkDelete || onBulkGroupUpdate || onBulkAssign || onBulkSms || onBulkExport || onBulkMerge || onBulkTeamAssign) && selectedIds.length > 0 && <div role="toolbar" aria-label="عملیات گروهی" className="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-3 text-sm dark:bg-slate-900">
        <span>{toPersianDigits(selectedIds.length)} مورد انتخاب شده</span>
        {onBulkGroupUpdate && <><select aria-label="گروه جدید برای انتخاب‌شده‌ها" value={bulkGroup} onChange={(event) => setBulkGroup(event.target.value)} className="rounded border p-1.5"><option value="">انتخاب گروه</option>{Object.entries(GROUP_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}{extraGroups.filter((grp) => !GROUP_LABELS[grp.value]).map((grp) => <option key={grp.value} value={grp.value}>{grp.label}</option>)}</select><button type="button" disabled={!bulkGroup} onClick={() => { if (bulkGroup) onBulkGroupUpdate(selectedIds, bulkGroup); setSelectedIds([]); setBulkGroup(''); }} className="rounded border px-3 py-1.5 disabled:opacity-50">اعمال گروه</button></>}
        {onBulkAssign && <><select aria-label="مسئول جدید برای انتخاب‌شده‌ها" value={bulkAssignee} onChange={(event) => setBulkAssignee(event.target.value)} className="rounded border p-1.5"><option value="">انتخاب مسئول</option>{availableUsers.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select><button type="button" disabled={!bulkAssignee} onClick={() => { if (bulkAssignee) onBulkAssign(selectedIds, bulkAssignee); setSelectedIds([]); setBulkAssignee(''); }} className="rounded border px-3 py-1.5 disabled:opacity-50">تغییر مسئول</button></>}
        {onBulkTeamAssign && <><select aria-label="تیم دسترسی جدید برای انتخاب‌شده‌ها" value={bulkTeam} onChange={(event) => setBulkTeam(event.target.value)} className="rounded border p-1.5"><option value="">افزودن تیم دسترسی</option>{availableTeams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select><button type="button" disabled={!bulkTeam} onClick={() => { if (bulkTeam) onBulkTeamAssign(selectedIds, bulkTeam); setSelectedIds([]); setBulkTeam(''); }} className="rounded border px-3 py-1.5 disabled:opacity-50">اعمال امنیت</button></>}
        {onBulkSms && <button type="button" onClick={() => onBulkSms(selectedIds)} className="rounded border px-3 py-1.5 text-emerald-700">پیامک به انتخاب‌شده‌ها</button>}
        {onBulkExport && <><label className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" aria-label="افزودن فعالیت‌ها و یادداشت‌ها به خروجی" checked={includeActivitiesAndNotes} onChange={(event) => setIncludeActivitiesAndNotes(event.target.checked)} />فعالیت‌ها و یادداشت‌ها</label><button type="button" onClick={() => onBulkExport(selectedIds, includeActivitiesAndNotes)} className="rounded border px-3 py-1.5">خروجی موارد انتخاب‌شده</button></>}
        {onBulkMerge && <button type="button" disabled={selectedIds.length < 2 || selectedIds.length > 11} onClick={() => onBulkMerge(selectedIds)} className="rounded border px-3 py-1.5 disabled:opacity-50">ادغام {toPersianDigits(selectedIds.length)} مورد انتخابی</button>}
        {onBulkDelete && <button type="button" onClick={() => { onBulkDelete(selectedIds); setSelectedIds([]); }} className="rounded border border-rose-200 px-3 py-1.5 text-rose-700">حذف انتخاب‌شده‌ها</button>}
      </div>}
      {/* Search Input Bar (if handler provided) */}
      {onSearchChange && (
        <div className="relative max-w-md">
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="جستجو در مخاطبان (نام، شرکت، تلفن، ایمیل، کد ملی)..."
            className="w-full pr-9 pl-8 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 transition outline-none shadow-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition p-0.5 cursor-pointer"
              title="پاک کردن جستجو"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      <div aria-label="فیلتر الفبایی" className="flex flex-wrap gap-1">
        <button type="button" aria-pressed={!selectedLetter} onClick={() => setSelectedLetter('')} className={`rounded px-2 py-1 text-xs ${!selectedLetter ? 'bg-emerald-600 text-white' : 'border'}`}>همه</button>
        {'اآبپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی'.split('').map((letter) => <button key={letter} type="button" aria-pressed={selectedLetter === letter} onClick={() => setSelectedLetter(letter)} className={`rounded px-2 py-1 text-xs ${selectedLetter === letter ? 'bg-emerald-600 text-white' : 'border'}`}>{letter}</button>)}
      </div>
      <div role="group" aria-label="فیلتر سنجاق‌ها" className="flex gap-2">
        <button type="button" aria-pressed={pinnedOnly} onClick={() => setPinnedOnly((value) => !value)} className={`rounded-lg border px-3 py-1.5 text-xs ${pinnedOnly ? 'bg-amber-500 text-white' : ''}`}>پین‌ها</button>
        {pinnedOnly && <button type="button" onClick={() => { setPinnedOnly(false); setSelectedLetter(''); }} className="rounded-lg border px-3 py-1.5 text-xs">حذف فیلتر</button>}
      </div>

      <div role="group" aria-label="نمای مخاطبان" className="flex gap-1 text-xs"><button type="button" aria-pressed={viewMode === 'table'} onClick={() => setViewMode('table')} className={`rounded border px-3 py-1.5 ${viewMode === 'table' ? 'bg-emerald-600 text-white' : ''}`}>نمای جدولی</button><button type="button" aria-pressed={viewMode === 'cards'} onClick={() => setViewMode('cards')} className={`rounded border px-3 py-1.5 ${viewMode === 'cards' ? 'bg-emerald-600 text-white' : ''}`}>نمای کارتی</button></div>

      {viewMode === 'cards' && <div aria-label="کارت‌های مخاطبان" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filteredContacts.map((contact) => {
        const name = contact.name || `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || 'بدون نام';
        const group = contact.customerGroups?.[0] || '';
        const color = group === 'VIP' ? 'border-r-4 border-amber-500' : group === 'Reseller' ? 'border-r-4 border-sky-500' : group === 'Loyal' ? 'border-r-4 border-emerald-500' : 'border-r-4 border-slate-300';
        const pinned = isItemPinned(contact.id);
        return <article key={contact.id} className={`rounded-xl border bg-white p-4 shadow-sm dark:bg-slate-900 ${color}`}>
          <div className="flex items-start justify-between gap-2"><label className="flex items-center gap-2"><input type="checkbox" aria-label={`انتخاب ${name}`} checked={selectedIds.includes(contact.id)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, contact.id] : current.filter((id) => id !== contact.id))} /><button type="button" onClick={() => onSelectContact?.(contact.id)} className="text-right font-semibold">{name}</button></label><button type="button" aria-label={`${pinned ? 'برداشتن سنجاق' : 'سنجاق کردن'} ${name}`} onClick={() => { togglePinItem({ id: contact.id, type: 'contact', title: name, subtitle: contact.accountName, url: `/contacts/${contact.id}` }); setPinRevision((value) => value + 1); }} className={pinned ? 'text-amber-600' : 'text-slate-400'}><Pin size={16} fill={pinned ? 'currentColor' : 'none'} /></button></div>
          {contact.accountName && <p className="mt-2 text-xs text-slate-500">{contact.accountName}</p>}
          {contact.phoneNumber && <a href={`tel:${contact.phoneNumber}`} className="mt-2 block text-sm" dir="ltr">{formatIranPhone(contact.phoneNumber)}</a>}
          {contact.customerGroups?.length ? <div className="mt-3 flex flex-wrap gap-1">{contact.customerGroups.map((item) => <span key={item} className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] dark:bg-slate-800">{groupColors[item] && <i aria-label={`رنگ ${GROUP_LABELS[item] || item}`} className="h-3 w-1 rounded-full" style={{ backgroundColor: groupColors[item] }} />}{GROUP_LABELS[item] || item}</span>)}</div> : null}
        </article>;
      })}{filteredContacts.length === 0 && !isLoading && <p className="rounded-xl border p-6 text-center text-sm text-slate-500">مخاطبی با مشخصات مورد نظر یافت نشد.</p>}</div>}

      {/* Table Container */}
      <div className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm ${viewMode === 'cards' ? 'hidden' : ''}`}>
        <div className="overflow-x-auto">
          <table className="bidar-contacts-table w-full text-right border-collapse font-vazirmatn">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs font-semibold select-none">
                {(onBulkDelete || onBulkGroupUpdate || onBulkAssign || onBulkSms || onBulkExport || onBulkMerge || onBulkTeamAssign) && <th className="py-3 px-3"><input type="checkbox" aria-label="انتخاب همه مخاطبان نمایش‌داده‌شده" checked={filteredContacts.length > 0 && filteredContacts.every((contact) => selectedIds.includes(contact.id))} onChange={(event) => setSelectedIds(event.target.checked ? Array.from(new Set([...selectedIds, ...filteredContacts.map((contact) => contact.id)])) : selectedIds.filter((id) => !filteredContacts.some((contact) => contact.id === id)))} /></th>}
                <th className="py-3 px-4 font-vazirmatn">نام و نام خانوادگی</th>
                {visible('accountName') && <th className="py-3 px-4 font-vazirmatn">شرکت مرتبط</th>}
                <th className="py-3 px-4 font-vazirmatn">گروه‌بندی</th>
                {visible('phoneNumber') && <th className="py-3 px-4 font-vazirmatn">شماره تماس</th>}
                {visible('emailAddress') && <th className="py-3 px-4 font-vazirmatn">ایمیل</th>}
                {visible('nationalCode') && <th className="py-3 px-4 font-vazirmatn">کد ملی</th>}
                {visible('createdAt') && <th className="py-3 px-4 font-vazirmatn">تاریخ ثبت</th>}
                <th className="py-3 px-4 text-center font-vazirmatn">سنجاق</th>
                <th className="py-3 px-4 text-center font-vazirmatn">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs text-slate-800 dark:text-slate-200">
              {filteredContacts.map((contact) => {
                const displayName =
                  contact.name ||
                  `${contact.firstName || ''} ${contact.lastName || ''}`.trim() ||
                  'بدون نام';

                const jalaliDate = contact.createdAt ? formatJalaliDate(contact.createdAt) : '—';
                const createdToday = contact.createdAt
                  ? tehranDay.format(new Date(contact.createdAt)) === tehranDay.format(new Date())
                  : false;
                const pinned = isItemPinned(contact.id);

                return (
                  <tr
                    key={contact.id}
                    onClick={() => onSelectContact?.(contact.id)}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                  >
                    {(onBulkDelete || onBulkGroupUpdate || onBulkAssign || onBulkSms || onBulkExport || onBulkMerge || onBulkTeamAssign) && <td className="px-3"><input type="checkbox" aria-label={`انتخاب ${displayName}`} checked={selectedIds.includes(contact.id)} onClick={(event) => event.stopPropagation()} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, contact.id] : current.filter((id) => id !== contact.id))} /></td>}
                    {/* Name & Avatar */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs flex-shrink-0 group-hover:bg-emerald-500/20 transition">
                          {displayName.charAt(0) || <User className="w-4 h-4" />}
                        </div>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition">
                          {displayName}
                        </span>
                        {createdToday && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">امروز</span>}
                      </div>
                    </td>

                    {/* Company */}
                    {visible('accountName') && <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">
                      {contact.accountName ? (
                        <div className="flex items-center gap-1.5 truncate">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 flex-shrink-0" />
                          <span className="truncate font-medium">{contact.accountName}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>}

                    {/* Customer Groups Tags */}
                    <td className="py-3.5 px-4">
                      {contact.customerGroups && contact.customerGroups.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {contact.customerGroups.map((g) => (
                            <span
                              key={g}
                              className="px-2 py-0.5 rounded-md text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-medium whitespace-nowrap inline-flex items-center shrink-0 gap-1"
                            >
                              {groupColors[g] && <i aria-label={`رنگ ${GROUP_LABELS[g] || g}`} className="h-3 w-1 rounded-full" style={{ backgroundColor: groupColors[g] }} />}
                              {GROUP_LABELS[g] || g}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    {/* Phone with tel: */}
                    {visible('phoneNumber') && <td className="py-3.5 px-4">
                      {contact.phoneNumber ? (
                        <a
                          href={`tel:${contact.phoneNumber}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 font-sans tabular-nums transition"
                          dir="ltr"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-600/70 dark:text-emerald-500/70" />
                          <span>{formatIranPhone(contact.phoneNumber)}</span>
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>}

                    {/* Email with mailto: */}
                    {visible('emailAddress') && <td className="py-3.5 px-4">
                      {contact.emailAddress ? (
                        <a
                          href={`mailto:${contact.emailAddress}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 font-sans tabular-nums transition truncate max-w-[180px]"
                          dir="ltr"
                        >
                          <Mail className="w-3.5 h-3.5 text-emerald-600/70 dark:text-emerald-400/70 flex-shrink-0" />
                          <span className="truncate">{contact.emailAddress}</span>
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>}

                    {/* Iranian National Code */}
                    {visible('nationalCode') && <td className="py-3.5 px-4 font-sans tabular-nums text-[11px] text-slate-600 dark:text-slate-400">
                      {contact.nationalCode ? toPersianDigits(contact.nationalCode) : '—'}
                    </td>}

                    {/* Creation Date */}
                    {visible('createdAt') && <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-1.5 font-sans tabular-nums text-[11px]" dir="ltr">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                        <span>{jalaliDate}</span>
                      </div>
                    </td>}

                    <td className="py-3.5 px-4 text-center">
                      <button type="button" aria-label={`${pinned ? 'برداشتن سنجاق' : 'سنجاق کردن'} ${displayName}`}
                        onClick={(event) => { event.stopPropagation(); togglePinItem({ id: contact.id, type: 'contact', title: displayName, subtitle: contact.accountName, url: `/contacts/${contact.id}` }); setPinRevision((value) => value + 1); }}
                        className={pinned ? 'rounded-lg bg-amber-100 p-2 text-amber-700' : 'rounded-lg p-2 text-slate-400 hover:text-amber-600'}>
                        <Pin size={14} fill={pinned ? 'currentColor' : 'none'} />
                      </button>
                    </td>

                    {/* Actions: Send SMS */}
                    <td className="py-3.5 px-4 text-center">
                      {contact.phoneNumber && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSendSms?.(contact);
                          }}
                          className="p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition cursor-pointer"
                          title="ارسال پیامک مستقیم"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredContacts.length === 0 && !isLoading && (
                <tr>
                  <td colSpan={emptyStateColumnCount} className="py-12 text-center text-slate-400 dark:text-slate-500 text-xs">
                    مخاطبی با مشخصات مورد نظر یافت نشد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary */}
        <div className="p-3 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
          <span>
            تعداد کل مخاطبان:{' '}
            <strong className="text-slate-800 dark:text-slate-200 font-semibold">
              {toPersianDigits(filteredContacts.length)}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
};

export default ContactsTable;
