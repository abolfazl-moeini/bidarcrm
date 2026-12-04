import React from 'react';

export interface EmptyStateProps {
  title: string;
  hint: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** Plan 3/4 — actionable empty state (one sentence + one primary CTA). */
export const EmptyState: React.FC<EmptyStateProps> = ({ title, hint, actionLabel, onAction }) => (
  <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center">
    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h3>
    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>
    {actionLabel && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export default EmptyState;
