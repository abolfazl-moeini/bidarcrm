import React from 'react';
import { CalendarClock } from 'lucide-react';
import { toPersianDigits } from '../../../lib/iran-format';

type Props = { activityAt?: string | null; today?: string; onSchedule?: () => void };
export const activityDayKey = (value: string): string => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((part) => part.type === type)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}`;
};

export const isDueTodayOrOverdue = (activityAt: string | null | undefined, today = activityDayKey(new Date().toISOString())): boolean =>
  Boolean(activityAt && activityDayKey(activityAt) <= today);

export const NextActivityIndicator: React.FC<Props> = ({ activityAt, today = activityDayKey(new Date().toISOString()), onSchedule }) => {
  let label = 'بدون فعالیت';
  let color = 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300';
  if (activityAt) {
    const dueDate = activityDayKey(activityAt);
    const days = Math.round((Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
    if (days > 0) {
      label = `${toPersianDigits(days)} روز مانده`;
      color = 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300';
    } else if (days === 0) {
      label = 'امروز';
      color = 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200';
    } else {
      label = `${toPersianDigits(Math.abs(days))} روز گذشته`;
      color = 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300';
    }
  }
  const content = <><CalendarClock size={12} />{label}</>;
  if (onSchedule) return <button type="button" aria-label={`برنامه‌ریزی فعالیت بعدی: ${label}`} onClick={(event) => { event.stopPropagation(); onSchedule(); }} className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium ${color}`}>{content}</button>;
  return <span aria-label={`فعالیت بعدی: ${label}`} className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium ${color}`}>{content}</span>;
};
