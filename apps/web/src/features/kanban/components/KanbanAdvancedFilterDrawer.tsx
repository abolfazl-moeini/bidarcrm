import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export interface KanbanAdvancedFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Plan 3 — side drawer hosting the AND/OR saved-filter builder in modern mode.
 * Body portal (no space-y margin leak), Escape + backdrop close, initial focus.
 */
export const KanbanAdvancedFilterDrawer: React.FC<KanbanAdvancedFilterDrawerProps> = ({
  open,
  onClose,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey, true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKey, true);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-50 m-0 bg-slate-950/60"
      style={{ margin: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="فیلتر پیشرفته"
        className="absolute inset-y-0 right-0 flex w-full max-w-lg flex-col bg-white dark:bg-slate-900 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 p-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">فیلتر پیشرفته</h2>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              قواعد AND / OR ذخیره‌شده — ستون‌های خروجی در پنجره خروجی CSV تنظیم می‌شوند.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن فیلتر پیشرفته"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
};

export default KanbanAdvancedFilterDrawer;
