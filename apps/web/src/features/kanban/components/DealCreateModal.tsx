/**
 * BidarCRM - DealCreateModal Component
 *
 * Two-pane Didar-style deal creation dialog:
 * - Right pane: deal specs (name with auto-title, amount, pipeline/stage/stepper,
 *   Jalali close date, lead source, assignee, visibility, description)
 * - Left pane tabs: buyer info (duplicate-buyer lock notice, new-buyer fields,
 *   groups, contact custom fields) and products (qty/unit-price/discount/totals)
 * - Dark & Light mode adaptive tokens, TanStack invalidation on success
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  X,
  Briefcase,
  Layers,
  Loader2,
  AlertCircle,
  User,
  Building2,
  Plus,
  Minus,
  Check,
} from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { queryKeys } from '../../../lib/query-keys';
import {
  Opportunity,
  Pipeline,
  PipelineStage,
  Contact,
  Account,
  BidarProduct,
  BidarLeadSource,
  EspoListResponse,
} from '../../../types/espocrm';
import { tomanToWords } from '../../../lib/number-to-words';
import {
  getJalaliParts,
  jalaliToGregorian,
  PERSIAN_MONTH_NAMES,
  getJalaliMonthLength,
} from '../../../lib/jalali';
import { toPersianDigits, formatCurrency } from '../../../lib/iran-format';
import { DEFAULT_PIPELINE_STAGES } from '../hooks/useKanbanDeals';
import { useAuth } from '../../auth/hooks/useAuth';

export interface DealCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (createdDeal: Opportunity) => void;
  defaultPipelineId?: string;
  defaultStageId?: string;
  stages?: PipelineStage[];
  initialContactId?: string;
  initialAccountId?: string;
}

export function parseTomanAmount(raw: string): number {
  if (!raw) return 0;
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  let normalized = raw;
  for (let i = 0; i < 10; i++) {
    normalized = normalized.replaceAll(persianDigits[i]!, String(i));
  }
  normalized = normalized.replace(/[^0-9.]/g, '');
  const parsed = parseFloat(normalized);
  return isNaN(parsed) ? 0 : parsed;
}

interface SelectedProductItem {
  product: BidarProduct;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
}

interface CurrencyOption { id: string; name: string; code: string; exchangeRate: number; precision: number; isBase: boolean; isActive: boolean }
interface CustomFieldDefinition { id: string; fieldKey: string; label: string; fieldType: string; options?: string[]; required?: boolean; isActive?: boolean }

const CUSTOMER_GROUP_OPTIONS = [
  { value: '', label: 'بدون گروه' },
  { value: 'VIP', label: 'ویژه (VIP)' },
  { value: 'Reseller', label: 'نمایندگان' },
  { value: 'Loyal', label: 'وفادار' },
  { value: 'Exhibition', label: 'نمایشگاهی' },
  { value: 'FirstPurchase', label: 'خرید اول' },
];

const NEW_BADGE_CLASS = 'inline-flex items-center rounded-md bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-400 text-[10px] font-semibold px-1.5 py-0.5';

function splitPersianName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: '', lastName: parts[0] as string };
  return { firstName: parts[0] as string, lastName: parts.slice(1).join(' ') };
}

export const DealCreateModal: React.FC<DealCreateModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  defaultPipelineId = '',
  defaultStageId = '',
  stages: propStages,
  initialContactId,
  initialAccountId,
}) => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [amount, setAmount] = useState('');
  const [currencyCode, setCurrencyCode] = useState('IRR');
  const [pipelineId, setPipelineId] = useState(defaultPipelineId);
  const [stageId, setStageId] = useState(defaultStageId);
  const [closeDate, setCloseDate] = useState('');
  const [description, setDescription] = useState('');
  const [bidarLeadSourceId, setBidarLeadSourceId] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');
  const [visibility, setVisibility] = useState('owner');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [buyerTab, setBuyerTab] = useState<'buyer' | 'products'>('buyer');

  // Contact and Account selection
  const [contactId, setContactId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [contactSearch, setContactSearch] = useState('');
  const [accountSearch, setAccountSearch] = useState('');
  const [showContactDropdown, setShowContactDropdown] = useState(false);
  const [showAccountDropdown, setShowAccountDropdown] = useState(false);

  // New-buyer inline details (§23)
  const [buyerMobile, setBuyerMobile] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [extraEmails, setExtraEmails] = useState<string[]>([]);
  const [extraPhones, setExtraPhones] = useState<string[]>([]);
  const [buyerGroup, setBuyerGroup] = useState('');
  const [buyerCustomValues, setBuyerCustomValues] = useState<Record<string, string>>({});

  // Jalali Date Picker State
  const currentJalali = useMemo(() => getJalaliParts(), []);
  const [jYear, setJYear] = useState<number>(currentJalali.year);
  const [jMonth, setJMonth] = useState<number>(currentJalali.month);
  const [jDay, setJDay] = useState<number>(currentJalali.day);

  // Products selection
  const [selectedProducts, setSelectedProducts] = useState<SelectedProductItem[]>([]);

  const currencyQuery = useQuery<EspoListResponse<CurrencyOption>>({
    queryKey: ['currencies', 'active'],
    queryFn: () => apiClient.get<EspoListResponse<CurrencyOption>>('/BidarCurrency?maxSize=200'),
    enabled: isOpen,
    staleTime: 1000 * 60 * 5,
  });
  useEffect(() => {
    const base = currencyQuery.data?.list?.find((currency) => currency.isBase && currency.isActive);
    if (base && currencyCode === 'IRR') setCurrencyCode(base.code);
  }, [currencyQuery.data, currencyCode]);

  // 1. Fetch Pipelines
  const pipelineQuery = useQuery<EspoListResponse<Pipeline>>({
    queryKey: queryKeys.pipelines.all,
    queryFn: () => apiClient.get<EspoListResponse<Pipeline>>('/Pipeline'),
    enabled: isOpen,
    staleTime: 1000 * 60 * 5,
  });

  const leadSourcesQuery = useQuery<EspoListResponse<BidarLeadSource>>({
    queryKey: ['bidarLeadSources'],
    queryFn: () => apiClient.get<EspoListResponse<BidarLeadSource>>('/BidarLeadSource?maxSize=100'),
    enabled: isOpen,
    staleTime: 0,
  });

  // 2. Fetch Contacts
  const contactsQuery = useQuery<EspoListResponse<Contact>>({
    queryKey: queryKeys.contacts.lists(),
    queryFn: () => apiClient.get<EspoListResponse<Contact>>('/Contact?maxSize=100'),
    enabled: isOpen,
    staleTime: 1000 * 60 * 3,
  });

  // 3. Fetch Accounts
  const accountsQuery = useQuery<EspoListResponse<Account>>({
    queryKey: queryKeys.accounts.lists(),
    queryFn: () => apiClient.get<EspoListResponse<Account>>('/Account?maxSize=100'),
    enabled: isOpen,
    staleTime: 1000 * 60 * 3,
  });

  // 4. Fetch Products (§23: always fresh on open; products are created mid-flow in E2E)
  const productsQuery = useQuery<EspoListResponse<BidarProduct>>({
    queryKey: ['products', 'list'],
    queryFn: async () => {
      try {
        return await apiClient.get<EspoListResponse<BidarProduct>>('/BidarProduct?maxSize=100');
      } catch {
        return { list: [], total: 0 };
      }
    },
    enabled: isOpen,
    staleTime: 0,
  });

  // 5. Users for assignee selection
  const usersQuery = useQuery<EspoListResponse<{ id: string; name?: string; userName?: string; isActive?: boolean }>>({
    queryKey: ['deal-create', 'users'],
    queryFn: () => apiClient.get('/User?maxSize=200&orderBy=name&order=asc'),
    enabled: isOpen,
    staleTime: 0,
  });

  // 6. Contact custom-field definitions for the buyer tab
  const contactFieldsQuery = useQuery<EspoListResponse<CustomFieldDefinition>>({
    queryKey: ['deal-create', 'contact-custom-fields'],
    queryFn: () => apiClient.get('/BidarCustomField?where[0][type]=equals&where[0][attribute]=entityType&where[0][value]=Contact&maxSize=200'),
    enabled: isOpen,
    staleTime: 0,
  });

  useEffect(() => {
    if (isOpen && user?.id && !assignedUserId) setAssignedUserId(user.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, user?.id]);

  const pipelines = pipelineQuery.data?.list || [];
  const activePipeline = pipelines.find((p) => p.id === pipelineId) || pipelines[0];

  // Stages fallback query
  const stagesQuery = useQuery<EspoListResponse<PipelineStage>>({
    queryKey: ['pipelineStages', pipelineId || activePipeline?.id || 'default'],
    queryFn: async () => {
      try {
        const pId = pipelineId || activePipeline?.id;
        const endpoint =
          pId && pId !== 'default'
            ? `/PipelineStage?maxSize=100&orderBy=order&where[0][type]=equals&where[0][attribute]=pipelineId&where[0][value]=${encodeURIComponent(pId)}`
            : '/PipelineStage?maxSize=100&orderBy=order';
        return await apiClient.get<EspoListResponse<PipelineStage>>(endpoint);
      } catch {
        return { list: [], total: 0 };
      }
    },
    enabled: isOpen && (!propStages || propStages.length === 0),
    staleTime: 1000 * 60 * 5,
  });

  const stages: PipelineStage[] = useMemo(() => {
    if (propStages && propStages.length > 0) {
      return propStages;
    }
    if (activePipeline?.stages && activePipeline.stages.length > 0) {
      return activePipeline.stages;
    }
    if (stagesQuery.data?.list && stagesQuery.data.list.length > 0) {
      return stagesQuery.data.list;
    }
    return DEFAULT_PIPELINE_STAGES;
  }, [propStages, activePipeline, stagesQuery.data]);

  // Live-verified stage IDs from the modal's own fresh fetch. Placeholder
  // DEFAULT_PIPELINE_STAGES IDs (stage-1/2/3) and any stale embedded lists are
  // never sent to the server: unverified IDs 403 on POST /Opportunity.
  const liveStageIds = useMemo(
    () => new Set((stagesQuery.data?.list || []).map((s) => s.id)),
    [stagesQuery.data],
  );
  // Set default stage when live stages load or change (never adopt placeholder IDs).
  useEffect(() => {
    const live = stagesQuery.data?.list || [];
    if (live.length > 0 && (!stageId || !live.some((s) => s.id === stageId))) {
      setStageId(live[0]!.id);
    }
  }, [stagesQuery.data, stageId]);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      // Drop entity caches from previous sessions: product/stage/contact/account
      // rows may have been deleted and recreated since (E2E §23 selects a
      // same-named product; two-pane buyer search must not see deleted rows).
      // Serving the stale list lets the user pick a deleted ID, whose item
      // POST then 403s with cannotRelateNonExisting, or hides the "new" badge.
      void queryClient.removeQueries({ queryKey: ['products', 'list'] });
      void queryClient.removeQueries({ queryKey: ['pipelineStages'] });
      void queryClient.removeQueries({ queryKey: ['contacts'] });
      void queryClient.removeQueries({ queryKey: ['accounts'] });
      setName('');
      setNameTouched(false);
      setAmount('');
      setCloseDate('');
      setDescription('');
      setContactId(initialContactId || '');
      setAccountId(initialAccountId || '');
      setContactSearch('');
      setAccountSearch('');
      setShowContactDropdown(false);
      setShowAccountDropdown(false);
      setSelectedProducts([]);
      setBuyerTab('buyer');
      setBuyerMobile('');
      setBuyerEmail('');
      setExtraEmails([]);
      setExtraPhones([]);
      setBuyerGroup('');
      setBuyerCustomValues({});
      setVisibility('owner');
      setAssignedUserId(user?.id || '');
      setError(null);
      if (defaultPipelineId) setPipelineId(defaultPipelineId);
      if (defaultStageId) setStageId(defaultStageId);
      else setStageId('');

      const nowJ = getJalaliParts();
      setJYear(nowJ.year);
      setJMonth(nowJ.month);
      setJDay(nowJ.day);
      const [gy, gm, gd] = jalaliToGregorian(nowJ.year, nowJ.month, nowJ.day);
      const pad = (n: number) => String(n).padStart(2, '0');
      setCloseDate(`${gy}-${pad(gm)}-${pad(gd)}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, defaultPipelineId, defaultStageId, initialContactId, initialAccountId]);

  // Filtered contacts
  const allContacts = contactsQuery.data?.list || [];
  const filteredContacts = useMemo(() => {
    if (!contactSearch.trim()) return allContacts.slice(0, 15);
    const q = contactSearch.toLowerCase();
    return allContacts
      .filter(
        (c) =>
          c.name?.toLowerCase().includes(q) ||
          c.phoneNumber?.includes(q) ||
          c.emailAddress?.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [allContacts, contactSearch]);

  // Filtered accounts
  const allAccounts = accountsQuery.data?.list || [];
  const filteredAccounts = useMemo(() => {
    if (!accountSearch.trim()) return allAccounts.slice(0, 15);
    const q = accountSearch.toLowerCase();
    return allAccounts.filter((a) => a.name?.toLowerCase().includes(q)).slice(0, 15);
  }, [allAccounts, accountSearch]);

  // Selected contact and account objects
  const selectedContact = allContacts.find((c) => c.id === contactId);
  const selectedAccount = allAccounts.find((a) => a.id === accountId);
  const isNewContact = Boolean(contactSearch.trim()) && !contactId && !filteredContacts.some((c) => c.name === contactSearch.trim());
  const isNewAccount = Boolean(accountSearch.trim()) && !accountId && !filteredAccounts.some((a) => a.name === accountSearch.trim());

  const autoTitleFor = (buyerName: string) => {
    if (!nameTouched) setName(`معامله ${buyerName}`);
  };

  useEffect(() => {
    if (!isOpen) return;
    if (initialContactId) {
      const contact = allContacts.find((item) => item.id === initialContactId);
      if (contact) { setContactId(contact.id); setContactSearch(contact.name || ''); }
    }
    if (initialAccountId) {
      const account = allAccounts.find((item) => item.id === initialAccountId);
      if (account) { setAccountId(account.id); setAccountSearch(account.name || ''); }
    }
  }, [isOpen, initialContactId, initialAccountId, allContacts, allAccounts]);

  // Prefill buyer custom-field values for an already stored contact
  useEffect(() => {
    if (!isOpen || !contactId) return;
    apiClient.get<EspoListResponse<{ fieldKey: string; value?: string }>>(`/BidarCustomFieldValue/Contact/${encodeURIComponent(contactId)}`)
      .then((response) => {
        const values: Record<string, string> = {};
        (response.list || []).forEach((row) => { values[row.fieldKey] = row.value || ''; });
        setBuyerCustomValues(values);
      })
      .catch(() => undefined);
  }, [isOpen, contactId]);

  // Handle contact selection
  const handleSelectContact = (c: Contact) => {
    setContactId(c.id);
    setContactSearch(c.name);
    setShowContactDropdown(false);
    autoTitleFor(c.name);
    if (c.accountId && !accountId) {
      setAccountId(c.accountId);
      const acc = allAccounts.find((a) => a.id === c.accountId);
      if (acc) setAccountSearch(acc.name);
    }
  };

  // Handle account selection
  const handleSelectAccount = (a: Account) => {
    setAccountId(a.id);
    setAccountSearch(a.name);
    setShowAccountDropdown(false);
  };

  // Sync Jalali date picker change to Gregorian closeDate
  const handleJalaliDateChange = (y: number, m: number, d: number) => {
    setJYear(y);
    setJMonth(m);
    setJDay(d);
    const [gy, gm, gd] = jalaliToGregorian(y, m, d);
    const pad = (n: number) => String(n).padStart(2, '0');
    setCloseDate(`${gy}-${pad(gm)}-${pad(gd)}`);
  };

  // Quick close date helper
  const handleQuickDate = (daysFromNow: number) => {
    const target = new Date();
    target.setDate(target.getDate() + daysFromNow);
    const j = getJalaliParts(target);
    handleJalaliDateChange(j.year, j.month, j.day);
  };

  // Products calculation and handlers
  const allProducts = productsQuery.data?.list || [];

  const productTotals = useMemo(() => {
    const count = selectedProducts.reduce((sum, item) => sum + item.quantity, 0);
    const total = selectedProducts.reduce((sum, item) => sum + item.quantity * item.unitPrice * (1 - (item.discountPercent || 0) / 100), 0);
    return { count, total };
  }, [selectedProducts]);

  const syncAmountFromProducts = (items: SelectedProductItem[]) => {
    const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice * (1 - (item.discountPercent || 0) / 100), 0);
    if (total > 0) setAmount(String(Math.round(total)));
  };

  const handleToggleProduct = (product: BidarProduct) => {
    setSelectedProducts((prev) => {
      const exists = prev.find((item) => item.product.id === product.id);
      let updated: SelectedProductItem[];
      if (exists) {
        updated = prev.filter((item) => item.product.id !== product.id);
      } else {
        updated = [...prev, { product, quantity: 1, unitPrice: product.unitPrice || 0, discountPercent: 0 }];
      }
      syncAmountFromProducts(updated);
      return updated;
    });
  };

  const handleUpdateProductQty = (productId: string, delta: number) => {
    setSelectedProducts((prev) => {
      const updated = prev
        .map((item) => {
          if (item.product.id === productId) {
            const nextQty = Math.max(1, item.quantity + delta);
            return { ...item, quantity: nextQty };
          }
          return item;
        })
        .filter((item) => item.quantity > 0);
      syncAmountFromProducts(updated);
      return updated;
    });
  };

  const handleUpdateProductPrice = (productId: string, field: 'unitPrice' | 'discountPercent', raw: string) => {
    const value = Math.max(0, parseTomanAmount(raw));
    setSelectedProducts((prev) => {
      const updated = prev.map((item) => (item.product.id === productId ? { ...item, [field]: field === 'discountPercent' ? Math.min(100, value) : value } : item));
      syncAmountFromProducts(updated);
      return updated;
    });
  };

  const ensureBuyerRecords = async (): Promise<{ contactId?: string; accountId?: string }> => {
    let resolvedContactId = contactId || undefined;
    let resolvedAccountId = accountId || undefined;
    if (!resolvedContactId && contactSearch.trim()) {
      const { firstName, lastName } = splitPersianName(contactSearch.trim());
      const created = await apiClient.post<{ id: string }>('/Contact', {
        firstName: firstName || undefined,
        lastName,
        name: contactSearch.trim(),
        phoneNumber: buyerMobile.trim() || undefined,
        phoneNumberData: [
          ...(buyerMobile.trim() ? [{ phoneNumber: buyerMobile.trim(), primary: true }] : []),
          ...extraPhones.map((phone) => phone.trim()).filter(Boolean).map((phone) => ({ phoneNumber: phone })),
        ],
        emailAddress: buyerEmail.trim() || undefined,
        emailAddressData: [
          ...(buyerEmail.trim() ? [{ emailAddress: buyerEmail.trim(), primary: true }] : []),
          ...extraEmails.map((email) => email.trim()).filter(Boolean).map((email) => ({ emailAddress: email })),
        ],
        customerGroups: buyerGroup ? [buyerGroup] : undefined,
      });
      resolvedContactId = created.id;
    } else if (resolvedContactId) {
      const extra: Record<string, unknown> = {};
      if (buyerGroup) {
        const current = allContacts.find((c) => c.id === resolvedContactId)?.customerGroups || [];
        extra.customerGroups = Array.from(new Set([...current, buyerGroup]));
      }
      if (Object.keys(extra).length > 0) {
        await apiClient.put(`/Contact/${encodeURIComponent(resolvedContactId)}`, extra).catch(() => undefined);
      }
    }
    if (resolvedContactId && Object.keys(buyerCustomValues).some((key) => buyerCustomValues[key]?.trim())) {
      await apiClient.post(`/BidarCustomFieldValue/Contact/${encodeURIComponent(resolvedContactId)}/save`, {
        values: Object.fromEntries(Object.entries(buyerCustomValues).filter(([, value]) => value?.trim())),
      }).catch(() => undefined);
    }
    if (!resolvedAccountId && accountSearch.trim()) {
      const createdAccount = await apiClient.post<{ id: string }>('/Account', { name: accountSearch.trim() });
      resolvedAccountId = createdAccount.id;
    }
    return { contactId: resolvedContactId, accountId: resolvedAccountId };
  };

  const handleSubmit = async (e: React.FormEvent, asWon: boolean = false) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('نام معامله الزامی است.');
      return;
    }

    const numericAmount = parseTomanAmount(amount);
    const incompatibleProduct = selectedProducts.find((item) => (item.product.currencyCode || 'IRR') !== currencyCode);
    if (incompatibleProduct) { setError(`ارز قیمت محصول «${incompatibleProduct.product.name}» با ارز معامله یکسان نیست.`); return; }
    const selectedStage =
      stages.find((s) => s.id === stageId) ||
      (stageId ? { id: stageId, mappedStatus: 'Prospecting', name: 'مرحله', order: 1 } : stages[0]);
    const finalStageId = stageId && liveStageIds.has(stageId) ? stageId : undefined;
    const finalPipelineId = activePipeline?.id || defaultPipelineId || undefined;
    const finalStageMapped = asWon ? 'Closed Won' : (selectedStage?.mappedStatus || 'Prospecting');

    let finalCloseDate = closeDate;
    if (!finalCloseDate) {
      const [gy, gm, gd] = jalaliToGregorian(jYear, jMonth, jDay);
      const pad = (n: number) => String(n).padStart(2, '0');
      finalCloseDate = `${gy}-${pad(gm)}-${pad(gd)}`;
    }

    setIsSubmitting(true);
    try {
      const buyer = await ensureBuyerRecords();
      // 1. Stage submission according to WEB-01 / BUG-05:
      // Send pipelineId, pipelineStageId, and stage: asWon ? 'Closed Won' : (selectedStage?.mappedStatus || 'Prospecting')
      const payload: Partial<Opportunity> = {
        name: trimmedName,
        amount: numericAmount,
        currencyCode,
        stage: finalStageMapped,
        probability: asWon ? 100 : undefined,
        pipelineId: finalPipelineId,
        pipelineStageId: asWon ? undefined : finalStageId,
        closeDate: finalCloseDate,
        description: description.trim() || undefined,
        bidarLeadSourceId: bidarLeadSourceId || undefined,
        contactId: buyer.contactId || undefined,
        contactName: buyer.contactId ? contactSearch.trim() || undefined : selectedContact?.name || undefined,
        accountId: buyer.accountId || undefined,
        accountName: buyer.accountId ? accountSearch.trim() || undefined : selectedAccount?.name || undefined,
        assignedUserId: assignedUserId || undefined,
      };

      const created = await apiClient.post<Opportunity>('/Opportunity', payload);

      // 2. If products were selected, create Deal Items
      if (created?.id && selectedProducts.length > 0) {
        for (const item of selectedProducts) {
          try {
            const lineTotal = item.quantity * item.unitPrice * (1 - (item.discountPercent || 0) / 100);
            await apiClient.post('/BidarDealItem', {
              opportunityId: created.id,
              opportunityName: created.name,
              productId: item.product.id,
              productName: item.product.name,
              name: item.product.name,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              discountPercent: item.discountPercent || 0,
              lineTotal,
              currencyCode,
            });
          } catch {
            // Silently continue for items
          }
        }
      }

      // Invalidate queries so Kanban and Dashboard update immediately
      queryClient.invalidateQueries({ queryKey: queryKeys.deals.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });

      if (onSuccess) {
        await onSuccess(created);
      }
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطا در ثبت معامله جدید';
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const amountInWords = useMemo(() => {
    const num = parseTomanAmount(amount);
    return num > 0 ? tomanToWords(num) : '';
  }, [amount]);

  const daysInJMonth = getJalaliMonthLength(jYear, jMonth);
  const activeUsers = (usersQuery.data?.list || []).filter((user) => user.isActive !== false);
  const contactFieldDefinitions = (contactFieldsQuery.data?.list || []).filter((field) => field.isActive !== false);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      data-testid="deal-create-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deal-create-modal-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto"
      dir="rtl"
    >
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-5 sm:p-6 space-y-4 my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="deal-create-modal-title"
                className="text-sm font-bold text-slate-900 dark:text-slate-100"
              >
                ثبت معامله جدید
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                تعریف فرصت فروش در کاریز با اطلاعات مالی و مشتری
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
            title="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 flex-shrink-0">
            <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form Body - Two Pane */}
        <form onSubmit={(e) => handleSubmit(e, false)} className="space-y-4 overflow-y-auto pr-1 flex-1">
          <div className="grid gap-5 md:grid-cols-2">
            {/* Right pane: deal specs */}
            <div className="space-y-4">
              {/* Deal Name */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  نام معامله <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  value={name}
                  onChange={(e) => { setName(e.target.value); setNameTouched(true); }}
                  placeholder="مثال: قرارداد پشتیبانی نرم‌افزار شرکت دماوند"
                  data-testid="deal-name-input"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition"
                  autoFocus
                />
              </div>

              {/* Deal Amount and Currency */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  مبلغ معامله
                </label>
                <select aria-label="ارز معامله" value={currencyCode} onChange={(event) => setCurrencyCode(event.target.value)} className="mb-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
                  {(currencyQuery.data?.list || []).filter((currency) => currency.isActive).map((currency) => <option key={currency.id} value={currency.code}>{currency.code} · {currency.name}</option>)}
                  {!(currencyQuery.data?.list || []).some((currency) => currency.code === 'IRR') && <option value="IRR">IRR · ریال</option>}
                </select>
                <div className="relative">
                  <input
                    type="text"
                    name="amount"
                    dir="ltr"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="مثال: ۲۵,۰۰۰,۰۰۰"
                    data-testid="deal-amount-input"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition font-mono text-left"
                  />
                </div>
                {amountInWords && (
                  <p data-testid="toman-words-preview" className="mt-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                    {amountInWords}
                  </p>
                )}
              </div>

              {/* Lead Source */}
              <div>
                <label htmlFor="deal-lead-source" className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">شیوه آشنایی</label>
                <select id="deal-lead-source" aria-label="شیوه آشنایی" value={bidarLeadSourceId} onChange={(event) => setBidarLeadSourceId(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
                  <option value="">انتخاب شیوه آشنایی</option>
                  {(leadSourcesQuery.data?.list || []).filter((source) => source.isActive !== false).map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}
                </select>
              </div>

              {/* Pipeline & Stage Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    کاریز فروش
                  </label>
                  <div className="relative">
                    <select
                      aria-label="کاریز معامله"
                      value={pipelineId || activePipeline?.id || ''}
                      onChange={(e) => {
                        setPipelineId(e.target.value);
                        const selected = pipelines.find((p) => p.id === e.target.value);
                        if (selected?.stages && selected.stages.length > 0) {
                          setStageId(selected.stages[0]!.id);
                        }
                      }}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none transition"
                    >
                      {pipelines.length === 0 ? (
                        <option value="">کاریز پیش‌فرض فروش</option>
                      ) : (
                        pipelines.map((pipe) => (
                          <option key={pipe.id} value={pipe.id}>
                            {pipe.name}
                          </option>
                        ))
                      )}
                    </select>
                    <Layers className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    مرحله کاریز
                  </label>
                  <select
                    aria-label="مرحله معامله"
                    value={stageId}
                    onChange={(e) => setStageId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none transition"
                  >
                    {stages.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} {st.probability ? `(${toPersianDigits(st.probability)}٪)` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Interactive Stage Stepper Strip */}
              <div>
                <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  جریان مرحله در کاریز (انتخاب مستقیم):
                </label>
                <div className="flex gap-1 overflow-x-auto pb-1" dir="rtl">
                  {stages.map((st) => {
                    const isSelected = st.id === stageId;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStageId(st.id)}
                        className={`flex-1 min-w-[70px] py-1.5 px-2 text-[10px] font-medium rounded-lg border text-center transition cursor-pointer truncate ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        {st.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Assignee & Visibility */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    مسئول معامله
                  </label>
                  <select
                    aria-label="مسئول معامله"
                    value={assignedUserId}
                    onChange={(event) => setAssignedUserId(event.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs outline-none"
                  >
                    <option value="">مسئول پیش‌فرض</option>
                    {activeUsers.map((u) => <option key={u.id} value={u.id}>{u.name || u.userName || u.id}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    سطح دسترسی
                  </label>
                  <select
                    aria-label="سطح دسترسی"
                    value={visibility}
                    onChange={(event) => setVisibility(event.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs outline-none"
                  >
                    <option value="owner">فقط مسئول</option>
                  </select>
                </div>
              </div>

              {/* Expected Close Date with Jalali Datepicker */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    تاریخ احتمالی بسته شدن (تقویم شمسی)
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleQuickDate(7)}
                      className="text-[10px] text-emerald-600 dark:text-emerald-400 hover:underline px-1 py-0.5 cursor-pointer"
                    >
                      ۱ هفته بعد
                    </button>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <button
                      type="button"
                      onClick={() => handleQuickDate(30)}
                      className="text-[10px] text-emerald-600 dark:text-emerald-400 hover:underline px-1 py-0.5 cursor-pointer"
                    >
                      ۱ ماه بعد
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={jDay}
                    onChange={(e) => handleJalaliDateChange(jYear, jMonth, parseInt(e.target.value, 10))}
                    className="px-2 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none"
                  >
                    {Array.from({ length: daysInJMonth }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        {toPersianDigits(d)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={jMonth}
                    onChange={(e) => handleJalaliDateChange(jYear, parseInt(e.target.value, 10), jDay)}
                    className="px-2 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none"
                  >
                    {PERSIAN_MONTH_NAMES.map((mName, idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        {mName}
                      </option>
                    ))}
                  </select>

                  <select
                    value={jYear}
                    onChange={(e) => handleJalaliDateChange(parseInt(e.target.value, 10), jMonth, jDay)}
                    className="px-2 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
                  >
                    {[currentJalali.year, currentJalali.year + 1, currentJalali.year + 2].map((y) => (
                      <option key={y} value={y}>
                        {toPersianDigits(y)}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="date"
                  value={closeDate}
                  onChange={(e) => setCloseDate(e.target.value)}
                  data-testid="deal-close-date-input"
                  className="sr-only"
                />

                {closeDate && (
                  <p className="mt-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium" dir="rtl">
                    تاریخ معادل میلادی: <span className="font-mono">{closeDate}</span>
                  </p>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  یادداشت یا توضیحات اولیه
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="نکات کلیدی مذاکره، نیاز مشتری یا تعهدات..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition resize-none"
                />
              </div>
            </div>

            {/* Left pane: buyer & products tabs */}
            <div className="space-y-3">
              <div role="tablist" aria-label="بخش‌های ثبت معامله" className="flex gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs">
                <button type="button" role="tab" aria-selected={buyerTab === 'buyer'} onClick={() => setBuyerTab('buyer')} className={`flex-1 rounded-lg px-3 py-1.5 font-medium ${buyerTab === 'buyer' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}>اطلاعات خریدار</button>
                <button type="button" role="tab" aria-selected={buyerTab === 'products'} onClick={() => setBuyerTab('products')} className={`flex-1 rounded-lg px-3 py-1.5 font-medium ${buyerTab === 'products' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}>افزودن محصول{selectedProducts.length > 0 && ` (${toPersianDigits(selectedProducts.length)})`}</button>
              </div>

              {buyerTab === 'buyer' && (
                <div className="space-y-3">
                  {/* Contact search */}
                  <div className="relative">
                    <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      <span>شخص مخاطب</span>
                      {isNewContact && <span className={NEW_BADGE_CLASS}>جدید</span>}
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={contactSearch}
                        onFocus={() => setShowContactDropdown(true)}
                        onChange={(e) => {
                          setContactSearch(e.target.value);
                          setShowContactDropdown(true);
                          if (!e.target.value) setContactId('');
                          if (e.target.value.trim() && !nameTouched) setName(`معامله ${e.target.value.trim()}`);
                        }}
                        placeholder="جستجوی شخص مخاطب..."
                        data-testid="deal-contact-selector"
                        className="w-full pr-8 pl-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition"
                      />
                      <User className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      {contactId && (
                        <button
                          type="button"
                          onClick={() => {
                            setContactId('');
                            setContactSearch('');
                          }}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    {showContactDropdown && (
                      <div className="absolute z-20 mt-1 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg max-h-40 overflow-y-auto">
                        {filteredContacts.length === 0 ? (
                          <div className="p-2 text-[11px] text-slate-400 text-center">مخاطبی یافت نشد</div>
                        ) : (
                          filteredContacts.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => handleSelectContact(c)}
                              className={`w-full text-right px-3 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between ${
                                contactId === c.id
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 font-semibold'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <span>{c.name}</span>
                              {c.phoneNumber && (
                                <span className="text-[10px] text-slate-400 font-mono" dir="ltr">
                                  {c.phoneNumber}
                                </span>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  {/* Existing-buyer lock notice (§23) */}
                  {selectedContact && (
                    <div className="space-y-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3">
                      <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                        این خریدار قبلا در دیدار شما ثبت شده است
                      </p>
                      <div className="grid gap-2">
                        <label className="block space-y-1 text-[11px]">تلفن قفل‌شده خریدار<input aria-label="تلفن قفل‌شده خریدار" readOnly value={selectedContact.phoneNumber || '—'} className="w-full rounded-lg border p-1.5 text-xs bg-slate-100 dark:bg-slate-800" dir="ltr" /></label>
                        <label className="block space-y-1 text-[11px]">ایمیل قفل‌شده خریدار<input aria-label="ایمیل قفل‌شده خریدار" readOnly value={selectedContact.emailAddress || '—'} className="w-full rounded-lg border p-1.5 text-xs bg-slate-100 dark:bg-slate-800" dir="ltr" /></label>
                        {selectedContact.assignedUserName && <p className="text-[11px] text-slate-500">[مسئول: {selectedContact.assignedUserName}]</p>}
                      </div>
                    </div>
                  )}

                  {/* New-buyer inline details */}
                  {(!contactId || isNewContact) && (
                    <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                      <label className="block space-y-1 text-[11px]">شماره موبایل<input aria-label="شماره موبایل خریدار" value={buyerMobile} onChange={(event) => setBuyerMobile(event.target.value)} placeholder="۰۹..." className="w-full rounded-lg border p-1.5 text-xs" dir="ltr" /></label>
                      <label className="block space-y-1 text-[11px]">ایمیل<input aria-label="ایمیل خریدار" value={buyerEmail} onChange={(event) => setBuyerEmail(event.target.value)} placeholder="name@example.ir" className="w-full rounded-lg border p-1.5 text-xs" dir="ltr" /></label>
                      {extraEmails.map((email, index) => (
                        <label key={`email-${index}`} className="block space-y-1 text-[11px]">ایمیل {toPersianDigits(index + 2)}<input aria-label={`ایمیل اضافی ${index + 1}`} value={email} onChange={(event) => setExtraEmails((current) => current.map((item, i) => (i === index ? event.target.value : item)))} className="w-full rounded-lg border p-1.5 text-xs" dir="ltr" /></label>
                      ))}
                      {extraPhones.map((phone, index) => (
                        <label key={`phone-${index}`} className="block space-y-1 text-[11px]">شماره تماس {toPersianDigits(index + 2)}<input aria-label={`شماره اضافی ${index + 1}`} value={phone} onChange={(event) => setExtraPhones((current) => current.map((item, i) => (i === index ? event.target.value : item)))} className="w-full rounded-lg border p-1.5 text-xs" dir="ltr" /></label>
                      ))}
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setExtraEmails((current) => [...current, ''])} className="rounded-lg border px-2 py-1 text-[11px]">افزودن ایمیل جدید</button>
                        <button type="button" onClick={() => setExtraPhones((current) => [...current, ''])} className="rounded-lg border px-2 py-1 text-[11px]">افزودن شماره جدید</button>
                      </div>
                      <label className="block space-y-1 text-[11px]">گروه مشتری<select aria-label="گروه مشتری" value={buyerGroup} onChange={(event) => setBuyerGroup(event.target.value)} className="w-full rounded-lg border p-1.5 text-xs">{CUSTOMER_GROUP_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                      {contactFieldDefinitions.length > 0 && (
                        <div className="space-y-2 border-t pt-2">
                          <p className="text-[11px] font-semibold">فیلدهای اختصاصی شخص</p>
                          {contactFieldDefinitions.map((field) => (
                            <label key={field.id} className="block space-y-1 text-[11px]">{field.label}<input aria-label={`فیلد ${field.label}`} value={buyerCustomValues[field.fieldKey] || ''} onChange={(event) => setBuyerCustomValues((current) => ({ ...current, [field.fieldKey]: event.target.value }))} className="w-full rounded-lg border p-1.5 text-xs" /></label>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Account search */}
                  <div className="relative">
                    <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      <span>شرکت / سازمان</span>
                      {isNewAccount && <span className={NEW_BADGE_CLASS}>جدید</span>}
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={accountSearch}
                        onFocus={() => setShowAccountDropdown(true)}
                        onChange={(e) => {
                          setAccountSearch(e.target.value);
                          setShowAccountDropdown(true);
                          if (!e.target.value) setAccountId('');
                        }}
                        placeholder="جستجوی شرکت..."
                        data-testid="deal-account-selector"
                        className="w-full pr-8 pl-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition"
                      />
                      <Building2 className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      {accountId && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountId('');
                            setAccountSearch('');
                          }}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    {showAccountDropdown && (
                      <div className="absolute z-20 mt-1 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg max-h-40 overflow-y-auto">
                        {filteredAccounts.length === 0 ? (
                          <div className="p-2 text-[11px] text-slate-400 text-center">شرکتی یافت نشد</div>
                        ) : (
                          filteredAccounts.map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => handleSelectAccount(a)}
                              className={`w-full text-right px-3 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between ${
                                accountId === a.id
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 font-semibold'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <span>{a.name}</span>
                              {a.industry && (
                                <span className="text-[10px] text-slate-400">{a.industry}</span>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {buyerTab === 'products' && (
                <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/50 dark:bg-slate-950/50">
                  {allProducts.length === 0 ? (
                    <p className="text-[11px] text-slate-400 text-center py-2">
                      محصول فعالی در سامانه ثبت نشده است.
                    </p>
                  ) : (
                    allProducts.map((prod) => {
                      const selected = selectedProducts.find((p) => p.product.id === prod.id);
                      return (
                        <div
                          key={prod.id}
                          className={`p-2 rounded-lg text-xs border transition ${
                            selected
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500/40 text-slate-900 dark:text-slate-100'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleToggleProduct(prod)}
                                aria-label={`انتخاب ${prod.name}`}
                                className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${
                                  selected
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'border-slate-300 dark:border-slate-600'
                                }`}
                              >
                                {selected && <Check className="w-3 h-3" />}
                              </button>
                              <div>
                                <span className="font-medium">{prod.name}</span>
                                {prod.unitPrice && (
                                  <span className="text-[10px] text-slate-400 block">
                                    {formatCurrency(prod.unitPrice)}
                                  </span>
                                )}
                              </div>
                            </div>

                            {selected && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateProductQty(prod.id, -1)}
                                  className="w-5 h-5 rounded bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-300"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-mono text-xs font-semibold w-5 text-center">
                                  {toPersianDigits(selected.quantity)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateProductQty(prod.id, 1)}
                                  className="w-5 h-5 rounded bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-300"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                          {selected && (
                            <div className="mt-2 grid grid-cols-2 gap-2">
                              <label className="block space-y-1 text-[10px]">مبلغ واحد<input aria-label={`مبلغ واحد ${prod.name}`} value={String(selected.unitPrice)} onChange={(event) => handleUpdateProductPrice(prod.id, 'unitPrice', event.target.value)} className="w-full rounded border p-1 text-xs" dir="ltr" /></label>
                              <label className="block space-y-1 text-[10px]">تخفیف (٪)<input aria-label={`تخفیف ${prod.name}`} value={String(selected.discountPercent)} onChange={(event) => handleUpdateProductPrice(prod.id, 'discountPercent', event.target.value)} className="w-full rounded border p-1 text-xs" dir="ltr" /></label>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                  {selectedProducts.length > 0 && (
                    <div className="flex items-center justify-between border-t pt-2 text-xs font-semibold">
                      <span>جمع اقلام: {toPersianDigits(productTotals.count)} قلم</span>
                      <span className="font-mono" dir="ltr">{formatCurrency(Math.round(productTotals.total))}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
            >
              انصراف
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => handleSubmit(e, true)}
                disabled={isSubmitting}
                data-testid="submit-deal-won-button"
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer disabled:opacity-50"
              >
                <span>ذخیره به صورت فروش موفق</span>
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                data-testid="submit-deal-button"
                className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer"
              >
                {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>ذخیره معامله</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DealCreateModal;
