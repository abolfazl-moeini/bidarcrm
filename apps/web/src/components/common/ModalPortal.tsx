import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export interface ModalPortalProps {
  label: string;
  labelledBy?: string;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}

/**
 * Plan 1 — shared dialog portal.
 * Renders into document.body so Tailwind `space-y-*` parents cannot inject
 * `margin-top` into the fixed backdrop. Includes Escape, scroll-lock,
 * one-time initial focus (never steals focus on re-render), focus trap,
 * and focus restoration on unmount.
 */
export const ModalPortal: React.FC<ModalPortalProps> = ({
  label,
  labelledBy,
  onClose,
  children,
  className = '',
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialogEl = dialogRef.current;
    const autofocusEl = dialogEl?.querySelector<HTMLElement>('[autofocus], [data-autofocus="true"]');
    const firstField = dialogEl?.querySelector<HTMLElement>(
      'input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
    );
    (autofocusEl || firstField)?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const items = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKey, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKey, true);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function' && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      onMouseDown={(e) => {
        if (e.target === dialogRef.current) onCloseRef.current();
      }}
      className={`fixed inset-0 z-50 m-0 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto ${className}`}
      style={{ margin: 0 }}
      dir="rtl"
    >
      {children}
    </div>,
    document.body,
  );
};

export default ModalPortal;
