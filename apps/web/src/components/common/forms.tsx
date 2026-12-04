import React from 'react';

const baseInput =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500';

export interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {}
export interface FormSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {}
export interface FormTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

/** Plan 1 — unified light/dark form primitives (no raw inputs in themed pages). */
export const FormInput = React.forwardRef<HTMLInputElement, FormInputProps>(
  ({ className = '', ...rest }, ref) => (
    <input ref={ref} {...rest} className={`${baseInput} ${className}`} />
  ),
);
FormInput.displayName = 'FormInput';

export const FormSelect = React.forwardRef<HTMLSelectElement, FormSelectProps>(
  ({ className = '', children, ...rest }, ref) => (
    <select ref={ref} {...rest} className={`${baseInput} ${className}`}>
      {children}
    </select>
  ),
);
FormSelect.displayName = 'FormSelect';

export const FormTextarea = React.forwardRef<HTMLTextAreaElement, FormTextareaProps>(
  ({ className = '', ...rest }, ref) => (
    <textarea ref={ref} {...rest} className={`${baseInput} resize-none ${className}`} />
  ),
);
FormTextarea.displayName = 'FormTextarea';

export const FORM_TOKENS_CSS_VARS = {
  '--bg-canvas': '#F4F6F8',
  '--bg-surface': '#FFFFFF',
  '--bg-subtle': '#F8FAFC',
  '--bg-input': '#FFFFFF',
  '--border-default': '#E2E8F0',
  '--text-primary': '#0F172A',
  '--text-secondary': '#64748B',
  '--accent-primary': '#16A34A',
} as const;
