import React, { useEffect, useState } from 'react';

export interface TourStep {
  target: string;
  title: string;
  body: string;
}

export interface GuidedTourOverlayProps {
  steps: TourStep[];
  onDone: () => void;
}

/**
 * Plan 4 — lightweight role-based tour. No heavy dependency.
 * Highlights [data-tour] targets, skips missing elements, Esc/arrows supported.
 */
export const GuidedTourOverlay: React.FC<GuidedTourOverlayProps> = ({ steps, onDone }) => {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);
  const step = steps[index];

  useEffect(() => {
    if (!step) {
      setVisible(false);
      onDone();
      return;
    }
    const el = document.querySelector(step.target) as HTMLElement | null;
    if (el) {
      el.classList.add('ring-2', 'ring-emerald-500', 'ring-offset-2');
      if (typeof el.scrollIntoView === 'function') {
        try {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch {
          // jsdom / non-visual envs — tour still works without scrolling.
        }
      }
    }
    return () => {
      el?.classList.remove('ring-2', 'ring-emerald-500', 'ring-offset-2');
    };
  }, [index, step, onDone]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setVisible(false);
        onDone();
      } else if (e.key === 'ArrowLeft') {
        // RTL: ArrowLeft moves forward to the next step
        if (index + 1 >= steps.length) {
          setVisible(false);
          onDone();
        } else {
          setIndex(index + 1);
        }
      } else if (e.key === 'ArrowRight') {
        // RTL: ArrowRight moves backward; stay on step 0 without closing
        if (index > 0) {
          setIndex(index - 1);
        }
      }
    };
    document.addEventListener('keydown', handleKey, true);
    return () => document.removeEventListener('keydown', handleKey, true);
  }, [index, steps.length, onDone]);

  if (!visible || !step) return null;

  const finish = () => {
    setVisible(false);
    onDone();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="راهنمای شروع" className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl">
        <p className="text-[11px] text-slate-400">
          گام {index + 1} از {steps.length} — زیر ۴۵ ثانیه
        </p>
        <h2 className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">{step.title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{step.body}</p>
        <div className="mt-4 flex items-center justify-between">
          <button type="button" onClick={finish} className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
            رد کردن
          </button>
          <div className="flex gap-2">
            {index > 0 && (
              <button type="button" onClick={() => setIndex((i) => i - 1)} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs">
                قبلی
              </button>
            )}
            <button
              type="button"
              onClick={() => (index + 1 >= steps.length ? finish() : setIndex((i) => i + 1))}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              {index + 1 >= steps.length ? 'تمام شد' : 'بعدی'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GuidedTourOverlay;
