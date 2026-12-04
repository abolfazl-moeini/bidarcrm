/**
 * BidarCRM - LeadCreateModal Component
 *
 * Creation dialog for prospective sales leads:
 * - First Name, Last Name, Company/Account Name
 * - Phone number, Email address, Lead Source
 * - Initial notes/description
 * - Light/dark mode adaptation
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Target,
  Phone,
  Mail,
  Building2,
  Share2,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { Lead } from '../../../types/espocrm';
import { ModalPortal } from '../../../components/common/ModalPortal';
import { DirtyConfirm } from '../../../components/common/DirtyConfirm';
import { useDirtyGuard } from '../../../lib/use-dirty-guard';

export interface LeadCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (created: Lead) => void;
}

const LEAD_SOURCES = [
  { id: 'Web Site', label: 'وب‌سایت' },
  { id: 'Call', label: 'تماس تلفنی' },
  { id: 'Exhibition', label: 'نمایشگاه' },
  { id: 'Campaign', label: 'کمپین تبلیغاتی' },
  { id: 'Recommendation', label: 'معرفی همکاران' },
  { id: 'Other', label: 'سایر' },
];

export const LeadCreateModal: React.FC<LeadCreateModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [source, setSource] = useState('Web Site');
  const [description, setDescription] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const resetForm = () => {
    setFirstName('');
    setLastName('');
    setAccountName('');
    setPhoneNumber('');
    setEmailAddress('');
    setSource('Web Site');
    setDescription('');
    setError(null);
  };

  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen]);

  const isDirty =
    firstName.trim() !== '' ||
    lastName.trim() !== '' ||
    accountName.trim() !== '' ||
    phoneNumber.trim() !== '' ||
    emailAddress.trim() !== '' ||
    description.trim() !== '' ||
    source !== 'Web Site';
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const guard = useDirtyGuard(isDirty, onClose);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedLastName = lastName.trim();
    if (!trimmedLastName) {
      setError('نام خانوادگی سرنخ الزامی است.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Partial<Lead> = {
        firstName: firstName.trim() || undefined,
        lastName: trimmedLastName,
        name: `${firstName.trim()} ${trimmedLastName}`.trim(),
        accountName: accountName.trim() || undefined,
        phoneNumber: phoneNumber.trim() || undefined,
        emailAddress: emailAddress.trim() || undefined,
        source: source || undefined,
        status: 'New',
        description: description.trim() || undefined,
      };

      const created = await apiClient.post<Lead>('/Lead', payload);
      resetForm();
      onSuccess?.(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ثبت سرنخ جدید.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalPortal label="ثبت سرنخ فروش جدید" labelledBy="lead-create-modal-title" onClose={guard.requestClose}>
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-5 sm:p-6 space-y-4 my-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h3 id="lead-create-modal-title" className="text-sm font-bold text-slate-900 dark:text-slate-100">
                ثبت سرنخ فروش جدید (Lead)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                مشتری احتمالی پیش از تبدیل به معامله و مخاطب
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={guard.requestClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
            title="بستن"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {guard.confirming && (
          <DirtyConfirm onConfirm={guard.confirmClose} onCancel={guard.cancelConfirm} />
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              const target = e.target as HTMLElement;
              if (target.tagName === 'TEXTAREA') {
                e.preventDefault();
                void handleSubmit(e as unknown as React.FormEvent);
              }
            }
          }}
          className="space-y-3.5"
        >
          {/* Name */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="lead-first-name" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                نام
              </label>
              <input
                id="lead-first-name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="نام"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none"
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="lead-last-name" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                نام خانوادگی <span className="text-rose-500">*</span>
              </label>
              <input
                id="lead-last-name"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="نام خانوادگی"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none"
              />
            </div>
          </div>

          {/* Company */}
          <div>
            <label htmlFor="lead-account-name" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              شرکت / سازمان
            </label>
            <div className="relative">
              <input
                id="lead-account-name"
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="نام شرکت یا کسب‌وکار"
                className="w-full pr-8 pl-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none"
              />
                <Building2 className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Phone & Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="lead-phone" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                شماره تماس
              </label>
              <div className="relative">
                <input
                  id="lead-phone"
                  type="tel"
                  dir="ltr"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="09121234567"
                  className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
                />
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label htmlFor="lead-email" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ایمیل
              </label>
              <div className="relative">
                <input
                  id="lead-email"
                  type="email"
                  dir="ltr"
                  value={emailAddress}
                  onChange={(e) => setEmailAddress(e.target.value)}
                  placeholder="name@mail.ir"
                  className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
                />
                <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Source */}
          <div>
            <label htmlFor="lead-source" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              منبع جذب سرنخ
            </label>
            <div className="relative">
              <select
                id="lead-source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full pr-8 pl-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none"
              >
                {LEAD_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <Share2 className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Description */}
          <div>
            <label htmlFor="lead-description" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              توضیحات اولیه
            </label>
            <textarea
              id="lead-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="نیازهای مشتری یا نکات ارتباط اول..."
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={guard.requestClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>ذخیره سرنخ</span>
            </button>
          </div>
        </form>
      </div>
    </ModalPortal>
  );
};

export default LeadCreateModal;
