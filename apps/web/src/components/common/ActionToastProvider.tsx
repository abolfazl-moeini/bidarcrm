import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

export interface ToastAction {
  id: string;
  message: string;
  nextLabel?: string;
  onNext?: () => void;
  onUndo?: () => void;
  durationMs?: number;
}

interface TimerState {
  timer: number | null;
  startedAt: number;
  remainingMs: number;
  paused: boolean;
}

interface ActionToastContextValue {
  notify: (action: Omit<ToastAction, 'id'>) => string;
  dismiss: (id: string) => void;
}

const ActionToastContext = createContext<ActionToastContextValue>({
  notify: () => '',
  dismiss: () => {},
});

export const useActionToast = (): ActionToastContextValue => useContext(ActionToastContext);

/**
 * Plan 3 — global undo + next-step toasts.
 * 8s countdown, true pause-on-hover/focus (no 0ms busy-loop), one next-step + one undo action.
 */
export const ActionToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastAction[]>([]);
  const states = useRef<Map<string, TimerState>>(new Map());

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((t) => t.id !== id));
    const state = states.current.get(id);
    if (state?.timer !== null && state?.timer !== undefined) {
      window.clearTimeout(state.timer);
    }
    states.current.delete(id);
  }, []);

  const startTimer = useCallback(
    (id: string, delayMs: number) => {
      const existing = states.current.get(id);
      if (existing?.timer !== null && existing?.timer !== undefined) {
        window.clearTimeout(existing.timer);
      }
      const remaining = Math.max(0, delayMs);
      const timer = window.setTimeout(() => {
        dismiss(id);
      }, remaining);
      states.current.set(id, {
        timer,
        startedAt: Date.now(),
        remainingMs: remaining,
        paused: false,
      });
    },
    [dismiss],
  );

  const pauseToast = useCallback((id: string) => {
    const state = states.current.get(id);
    if (!state || state.paused) return;
    if (state.timer !== null) {
      window.clearTimeout(state.timer);
    }
    const elapsed = Date.now() - state.startedAt;
    states.current.set(id, {
      timer: null,
      startedAt: state.startedAt,
      remainingMs: Math.max(0, state.remainingMs - elapsed),
      paused: true,
    });
  }, []);

  const resumeToast = useCallback(
    (id: string) => {
      const state = states.current.get(id);
      if (!state || !state.paused) return;
      startTimer(id, Math.max(500, state.remainingMs));
    },
    [startTimer],
  );

  const notify = useCallback(
    (action: Omit<ToastAction, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const duration = action.durationMs ?? 8000;
      setToasts((current) => [...current, { ...action, id, durationMs: duration }]);
      startTimer(id, duration);
      return id;
    },
    [startTimer],
  );

  useEffect(
    () => () => {
      states.current.forEach((state) => {
        if (state.timer !== null) window.clearTimeout(state.timer);
      });
      states.current.clear();
    },
    [],
  );

  return (
    <ActionToastContext.Provider value={{ notify, dismiss }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 left-1/2 z-[60] flex w-full max-w-md -translate-x-1/2 flex-col gap-2 px-4"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            onMouseEnter={() => pauseToast(toast.id)}
            onMouseLeave={() => resumeToast(toast.id)}
            onFocus={() => pauseToast(toast.id)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                resumeToast(toast.id);
              }
            }}
            className="pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-xs text-slate-800 dark:text-slate-100 shadow-2xl"
          >
            <span className="flex-1">{toast.message}</span>
            <span className="flex shrink-0 items-center gap-2">
              {toast.nextLabel && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onNext?.();
                    dismiss(toast.id);
                  }}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
                >
                  {toast.nextLabel}
                </button>
              )}
              {toast.onUndo && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onUndo?.();
                    dismiss(toast.id);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200"
                >
                  بازگردانی
                </button>
              )}
            </span>
          </div>
        ))}
      </div>
    </ActionToastContext.Provider>
  );
};

export default ActionToastProvider;
