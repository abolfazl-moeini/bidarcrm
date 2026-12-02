import React, { useState, useMemo, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Loader2, Send } from 'lucide-react';
import { flushOfflineLeadQueue, enqueueOfflineLead, OfflineLead } from '../features/leads/offlineLeadQueue';

export const PublicLeadCapturePage: React.FC = () => {
  const formTitle = useMemo(() => {
    if (typeof window === 'undefined') return 'درخواست مشاوره رایگان';
    const params = new URLSearchParams(window.location.search);
    return params.get('formTitle')?.trim() || 'درخواست مشاوره رایگان';
  }, []);

  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [accountName, setAccountName] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');

  useEffect(() => {
    const syncQueuedLeads = async () => {
      const result = await flushOfflineLeadQueue(async (lead) => {
        const response = await fetch('/api/v1/BidarLeadCapture', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead) });
        return response.ok;
      });
      if (result.sent > 0) {
        setOfflineSaved(result.remaining > 0);
        setSyncNotice(result.remaining === 0 ? 'اطلاعات آفلاین همگام شد.' : `${result.sent} لید همگام شد؛ ${result.remaining} مورد برای تلاش بعدی باقی ماند.`);
      }
    };
    window.addEventListener('online', syncQueuedLeads);
    if (navigator.onLine) void syncQueuedLeads();
    return () => window.removeEventListener('online', syncQueuedLeads);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !phoneNumber.trim()) {
      setError('نام و شماره موبایل الزامی است.');
      return;
    }

    setIsSubmitting(true);
    let submission: OfflineLead | null = null;
    try {
      const lead: OfflineLead = submission = {
        externalId: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `lead-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: name.trim(), phoneNumber: phoneNumber.trim(),
        emailAddress: emailAddress.trim() || undefined,
        accountName: accountName.trim() || undefined,
        description: description.trim() || undefined,
        capturedAt: new Date().toISOString(),
      };
      const res = await fetch('/api/v1/BidarLeadCapture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lead),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.message || 'خطا در ثبت اطلاعات.');
      }
      setSubmitted(true);
    } catch (err) {
      if (err instanceof TypeError) {
        try {
          if (!submission) throw new Error('دادهٔ لید برای صف آفلاین در دسترس نیست.');
          enqueueOfflineLead(submission);
          setOfflineSaved(true);
          setSubmitted(true);
          return;
        } catch (queueError) {
          setError(queueError instanceof Error ? queueError.message : 'ذخیرهٔ آفلاین اطلاعات ناموفق بود.');
          return;
        }
      }
      setError(err instanceof Error ? err.message : 'خطا در ثبت اطلاعات.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center p-4 bg-[#F4F6F8] dark:bg-[#0B0F19] text-slate-800 dark:text-slate-100"
      dir="rtl"
      lang="fa"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="text-center pb-3 border-b border-slate-100 dark:border-slate-800">
          <h1 className="font-bold text-slate-900 dark:text-white text-base">{formTitle}</h1>
          <p className="text-xs text-slate-500 mt-1">فرم ثبت اطلاعات در بیدار CRM</p>
        </div>

        {submitted ? (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <span>{offlineSaved ? 'ثبت آفلاین شد و به محض اتصال همگام می‌شود.' : syncNotice || 'اطلاعات شما با موفقیت ثبت شد. کارشناسان ما به زودی با شما تماس می‌گیرند.'}</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                نام و نام خانوادگی <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="نام و نام خانوادگی"
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                شماره موبایل <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                name="phoneNumber"
                dir="ltr"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="09123456789"
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                آدرس ایمیل
              </label>
              <input
                type="email"
                name="emailAddress"
                dir="ltr"
                value={emailAddress}
                onChange={(e) => setEmailAddress(e.target.value)}
                placeholder="name@company.ir"
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                نام شرکت / سازمان
              </label>
              <input
                type="text"
                name="accountName"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="نام شرکت"
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                توضیحات
              </label>
              <textarea
                rows={2}
                name="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="توضیحات و نیازمندی شما..."
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5 rotate-180" />}
              <span>ثبت درخواست</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
