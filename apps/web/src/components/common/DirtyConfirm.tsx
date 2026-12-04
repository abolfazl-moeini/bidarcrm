import React from 'react';

export interface DirtyConfirmProps {
  onConfirm: () => void;
  onCancel: () => void;
}

/** Inline dirty-check confirm — keeps typed input safe from accidental close. */
export const DirtyConfirm: React.FC<DirtyConfirmProps> = ({ onConfirm, onCancel }) => (
  <div
    role="alertdialog"
    aria-label="تغییرات ذخیره‌نشده"
    className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200"
  >
    <p className="font-semibold">تغییرات ذخیره‌نشده — بستن؟</p>
    <p className="mt-0.5 text-[11px] opacity-80">متن تایپ‌شده با بستن از بین می‌رود.</p>
    <div className="mt-2 flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-lg border border-amber-500/40 px-3 py-1.5 font-semibold hover:bg-amber-500/10"
      >
        ادامه ویرایش
      </button>
      <button
        type="button"
        onClick={onConfirm}
        className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-500"
      >
        بستن بدون ذخیره
      </button>
    </div>
  </div>
);

export default DirtyConfirm;
