/**
 * BidarCRM - DealSidebar Component
 *
 * Renders the deal details sidebar:
 * - Deal financial overview (formatted in Toman)
 * - Current stage and expected close date
 * - Contact and account direct communication links (tel:, mailto:)
 * - Rotten alert badge
 * - Stage actions (Mark Won, Mark Lost)
 * - Light and dark mode adaptive surfaces
 */

import React, { useEffect, useState } from 'react';
import {
  Building2,
  User,
  Phone,
  Mail,
  Calendar,
  CheckCircle2,
  XCircle,
  Tag,
  Clock,
  ClipboardList,
  Plus,
  MessageCircle,
  Copy,
} from 'lucide-react';
import { Opportunity, PipelineStage } from '../../../types/espocrm';
import { formatCurrencyCodeAmount } from '../../../lib/currency';
import { formatJalaliDate } from '../../../lib/jalali';
import { RottenBadge } from '../../kanban/components/RottenBadge';
import { apiClient } from '../../../lib/api-client';
import { CustomFieldValuesEditor } from './CustomFieldValuesEditor';

type SidebarCard = { id: string; name: string; cardType: string; status: string; priority: string };

const cardStatusLabels: Record<string, string> = { New: 'جدید', InProgress: 'در حال انجام', Waiting: 'در انتظار', Closed: 'بسته شده' };

export interface DealSidebarProps {
  deal: Opportunity & { contactPhone?: string; contactEmail?: string };
  stages?: PipelineStage[];
  onUpdateStage?: (stageId: string, stageName?: string) => void;
  onMarkWon?: () => void;
  onMarkLost?: () => void;
  className?: string;
}

export const DealSidebar: React.FC<DealSidebarProps> = ({
  deal,
  stages,
  onUpdateStage,
  onMarkWon,
  onMarkLost,
  className = '',
}) => {
  const isWon = deal.stage === 'Closed Won' || deal.stage === 'برنده';
  const isLost = deal.stage === 'Closed Lost' || deal.stage === 'باخته';
  // §22: care cards linked to this opportunity.
  const [sidebarCards, setSidebarCards] = useState<SidebarCard[]>([]);
  const [showCardForm, setShowCardForm] = useState(false);
  const [newCardName, setNewCardName] = useState('');
  const [newCardType, setNewCardType] = useState('Activity');
  const [newCardPriority, setNewCardPriority] = useState('Normal');
  const [cardError, setCardError] = useState('');
  const [cardSaving, setCardSaving] = useState(false);
  const [emailCopied, setEmailCopied] = useState(false);
  const copyEmail = async () => {
    if (!deal.contactEmail) return;
    try {
      await window.navigator.clipboard.writeText(deal.contactEmail);
      setEmailCopied(true);
      window.setTimeout(() => setEmailCopied(false), 2000);
    } catch {
      setCardError('کپی ایمیل ناموفق بود.');
    }
  };
  const whatsappNumber = (deal.contactPhone || '').replace(/\D/g, '').replace(/^0/, '98');
  const loadSidebarCards = async () => {
    try {
      const response = await apiClient.get<{ list: SidebarCard[] }>(
        `/BidarCareCard?maxSize=100&where[0][type]=equals&where[0][attribute]=opportunityId&where[0][value]=${encodeURIComponent(deal.id)}`,
      );
      setSidebarCards(response.list || []);
    } catch {
      setSidebarCards([]);
    }
  };
  useEffect(() => {
    setShowCardForm(false);
    setNewCardName('');
    setCardError('');
    void loadSidebarCards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deal.id]);
  const createSidebarCard = async () => {
    if (!newCardName.trim()) { setCardError('عنوان کارت الزامی است.'); return; }
    setCardSaving(true);
    setCardError('');
    try {
      await apiClient.post('/BidarCareCard', {
        name: newCardName.trim(), cardType: newCardType, priority: newCardPriority,
        status: 'New', opportunityId: deal.id,
        contactId: (deal as { contactId?: string }).contactId || undefined,
        accountId: (deal as { accountId?: string }).accountId || undefined,
      });
      setNewCardName('');
      setShowCardForm(false);
      await loadSidebarCards();
    } catch (cause) {
      setCardError(cause instanceof Error ? cause.message : 'ساخت کارت ناموفق بود.');
    } finally {
      setCardSaving(false);
    }
  };

  return (
    <div
      className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5 shadow-sm ${className}`}
      dir="rtl"
    >
      {/* 1. Header & Stage Status */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5">
            <Tag className="w-3 h-3" />
            <span>{deal.pipelineName || 'کاریز اصلی'}</span>
          </span>
          <RottenBadge deal={deal} />
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">{deal.name}</h2>
      </div>

      {/* 2. Amount & Stage Highlights */}
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 space-y-3">
        <div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-0.5">مبلغ معامله</span>
          <span className="text-lg font-bold text-emerald-700 dark:text-emerald-400 font-mono tracking-tight text-left block" dir="ltr">
            {formatCurrencyCodeAmount(deal.amount || 0, deal.currencyCode || 'IRR')}
          </span>
        </div>

        <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">مرحله فعلی:</span>
          <span className="font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 px-2.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-800">
            {deal.stage}
          </span>
        </div>

        {stages && stages.length > 0 && onUpdateStage && (
          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1.5">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">انتقال سریع مرحله:</span>
            <div className="flex flex-wrap gap-1.5">
              {stages.map((st) => {
                const isCurrent =
                  deal.pipelineStageId === st.id ||
                  deal.stage === st.name ||
                  Boolean(st.mappedStatus && deal.stage === st.mappedStatus);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onUpdateStage(st.id, st.name)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                      isCurrent
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {st.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {deal.closeDate && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">تاریخ احتمالی:</span>
            <span className="font-mono text-slate-700 dark:text-slate-300 flex items-center gap-1" dir="ltr">
              <Calendar className="w-3 h-3 text-slate-400" />
              <span>{formatJalaliDate(deal.closeDate)}</span>
            </span>
          </div>
        )}

        {deal.daysSinceLastActivity !== undefined && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">آخرین تعامل:</span>
            <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-400" />
              <span>{deal.daysSinceLastActivity} روز پیش</span>
            </span>
          </div>
        )}
      </div>

      {/* 3. Customer Contacts */}
      <div className="space-y-3 pt-2">
        <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">مشتری و اطلاعات تماس</h3>

        {deal.accountName && (
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs">
            <Building2 className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <div className="truncate">
              <span className="text-[10px] text-slate-400 block">شرکت / سازمان</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{deal.accountName}</span>
            </div>
          </div>
        )}

        {deal.contactName && (
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs">
            <User className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <div className="truncate">
              <span className="text-[10px] text-slate-400 block">شخص رابط</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{deal.contactName}</span>
            </div>
          </div>
        )}

        {deal.contactPhone && (
          <a
            href={`tel:${deal.contactPhone}`}
            className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition"
            dir="ltr"
          >
            <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            <span className="font-mono">{deal.contactPhone}</span>
          </a>
        )}

        {deal.contactEmail && (
          <a
            href={`mailto:${deal.contactEmail}`}
            className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition"
            dir="ltr"
          >
            <Mail className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            <span className="font-mono truncate">{deal.contactEmail}</span>
          </a>
        )}
        {(deal.contactPhone || deal.contactEmail) && (
          <div className="flex flex-wrap gap-1.5" aria-label="اقدامات سریع ارتباطی">
            {deal.contactPhone && (
              <a
                href={`https://wa.me/${whatsappNumber}`}
                target="_blank"
                rel="noreferrer"
                aria-label="گفتگو در واتساپ"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold hover:bg-emerald-600/20 transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>واتساپ</span>
              </a>
            )}
            {deal.contactEmail && (
              <button
                type="button"
                onClick={() => void copyEmail()}
                aria-label="کپی ایمیل"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-semibold hover:text-slate-900 dark:hover:text-slate-100 transition"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{emailCopied ? 'کپی شد' : 'کپی ایمیل'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4. Stage Action Buttons */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
        <button
          type="button"
          onClick={onMarkWon}
          disabled={isWon}
          className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
            isWon
              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{isWon ? 'معامله برنده شد' : 'ثبت به عنوان فروش موفق (برنده)'}</span>
        </button>

        <button
          type="button"
          onClick={onMarkLost}
          disabled={isLost}
          className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
            isLost
              ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 border border-slate-300 dark:border-slate-700'
              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
          }`}
        >
          <XCircle className="w-4 h-4" />
          <span>{isLost ? 'معامله مختومه و باخته است' : 'ثبت به عنوان معامله ناموفق (باخته)'}</span>
        </button>
      </div>

      {/* 5. Current care cards (§22) */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <ClipboardList className="w-3.5 h-3.5" />
            <span>کارت‌های جاری</span>
            {sidebarCards.length > 0 && <span className="rounded-full bg-emerald-100 px-1.5 text-[10px] text-emerald-700">{sidebarCards.length}</span>}
          </h3>
          <button
            type="button"
            onClick={() => setShowCardForm((value) => !value)}
            className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 rounded-lg dark:text-emerald-400 dark:hover:bg-emerald-950/40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>افزودن کارت</span>
          </button>
        </div>
        {showCardForm && (
          <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <label className="block space-y-1 text-[11px]">عنوان کارت جدید<input aria-label="عنوان کارت جدید" value={newCardName} onChange={(event) => setNewCardName(event.target.value)} className="w-full rounded-lg border p-1.5 text-xs" /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1 text-[11px]">نوع کارت<select aria-label="نوع کارت جدید" value={newCardType} onChange={(event) => setNewCardType(event.target.value)} className="w-full rounded-lg border p-1.5 text-xs"><option value="Activity">فعالیت‌محور</option><option value="Kanban">کانبان</option><option value="Ticket">تیکت</option></select></label>
              <label className="block space-y-1 text-[11px]">اولویت<select aria-label="اولویت کارت جدید" value={newCardPriority} onChange={(event) => setNewCardPriority(event.target.value)} className="w-full rounded-lg border p-1.5 text-xs"><option value="Low">کم</option><option value="Normal">معمولی</option><option value="High">زیاد</option><option value="Urgent">فوری</option></select></label>
            </div>
            <button type="button" disabled={cardSaving} onClick={() => void createSidebarCard()} className="w-full rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">ذخیره کارت جدید</button>
            {cardError && <p role="alert" className="text-[11px] text-rose-600">{cardError}</p>}
          </div>
        )}
        {sidebarCards.length ? (
          <ul className="space-y-1.5">
            {sidebarCards.map((card) => (
              <li key={card.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs">
                <span className="truncate font-medium">{card.name}</span>
                <span className="shrink-0 rounded bg-slate-200/80 dark:bg-slate-700 px-1.5 py-0.5 text-[10px]">{cardStatusLabels[card.status] || card.status}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] text-slate-400">هنوز کارتی برای این معامله ثبت نشده است.</p>
        )}
      </div>

      {/* 6. Custom fields (§10) */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
        <CustomFieldValuesEditor entityType="Opportunity" recordId={deal.id} />
      </div>
    </div>
  );
};

export default DealSidebar;
