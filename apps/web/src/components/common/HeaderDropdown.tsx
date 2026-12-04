import React, { useEffect, useRef } from 'react';

export interface HeaderDropdownProps {
  open: boolean;
  onClose: () => void;
  triggerRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  className?: string;
  label: string;
}

/**
 * Plan 1 — shared header dropdown with explicit light/dark tokens,
 * click-outside (excluding optional triggerRef) and Escape handling.
 */
export const HeaderDropdown: React.FC<HeaderDropdownProps> = ({
  open,
  onClose,
  triggerRef,
  children,
  className = '',
  label,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const handleMouse = (e: MouseEvent) => {
      const target = e.target as Node;
      if (ref.current?.contains(target)) return;
      if (triggerRef?.current?.contains(target)) return;
      onCloseRef.current();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    document.addEventListener('mousedown', handleMouse);
    document.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('mousedown', handleMouse);
      document.removeEventListener('keydown', handleKey, true);
    };
  }, [open, triggerRef]);

  if (!open) return null;

  return (
    <div ref={ref} aria-label={label}>
      <div
        role="menu"
        className={`absolute left-0 mt-2 w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-xl z-50 p-1 ${className}`}
      >
        {children}
      </div>
    </div>
  );
};

export default HeaderDropdown;
