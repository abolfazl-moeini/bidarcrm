import React, { useState } from 'react';

const STORAGE_KEY = 'bidar_dashboard_checklist_dismissed';

/** Plan 4 — closable quick-start checklist (3 real actions, auto-hides when done). */
export const DashboardChecklist: React.FC<{ onNavigate?: (path: string) => void }> = ({ onNavigate }) => {
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  });
  if (dismissed) return null;
  const dismiss = () => {
    setDismissed(true);
    if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, 'true');
  };
  return (
    <section aria-label="شروع سریع" className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 dark:bg-emerald-950/20">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100">شروع سریع — ۳ قدم اول</h2>
        <button type="button" onClick={dismiss} aria-label="بستن راهنمای شروع" className="text-xs text-slate-400 hover:text-slate-600">
          بستن
        </button>
      </div>
      <ol className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
        <li>
          ۱. <button type="button" onClick={() => onNavigate?.('/leads')} className="text-emerald-700 underline dark:text-emerald-400">ثبت اولین سرنخ</button>
        </li>
        <li>
          ۲. <button type="button" onClick={() => onNavigate?.('/kanban')} className="text-emerald-700 underline dark:text-emerald-400">جابه‌جایی یک معامله در کاریز</button>
        </li>
        <li>
          ۳. <button type="button" onClick={() => onNavigate?.('/activities')} className="text-emerald-700 underline dark:text-emerald-400">ثبت یک فعالیت</button>
        </li>
      </ol>
    </section>
  );
};

export default DashboardChecklist;
