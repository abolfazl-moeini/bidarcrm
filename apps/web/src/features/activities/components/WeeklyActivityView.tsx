import React from 'react';
import { formatJalaliDate } from '../../../lib/jalali';
import type { UnifiedActivity } from '../../../pages/ActivitiesPage';

type Props = { activities: UnifiedActivity[]; anchorDate?: Date; onSelectActivity?: (activity: UnifiedActivity) => void };
const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const WeeklyActivityView: React.FC<Props> = ({ activities, anchorDate = new Date(), onSelectActivity }) => {
  const dayOfWeek = (anchorDate.getDay() + 1) % 7;
  const saturday = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - dayOfWeek);
  const days = Array.from({ length: 7 }, (_, index) => new Date(saturday.getFullYear(), saturday.getMonth(), saturday.getDate() + index));
  const hours = Array.from({ length: 15 }, (_, index) => index + 9);
  const events = activities.filter((activity) => activity.status !== 'Completed');
  return <div className="overflow-auto rounded-xl border bg-white dark:bg-slate-900" aria-label="تقویم هفتگی ساعتی">
    <div className="grid min-w-[920px] grid-cols-[64px_repeat(7,minmax(110px,1fr))]" dir="rtl">
      <div className="sticky top-0 z-10 border-b bg-slate-50 p-2 dark:bg-slate-800">ساعت</div>
      {days.map((day) => <div key={dayKey(day)} className="sticky top-0 z-10 border-b border-r bg-slate-50 p-2 text-center text-xs font-semibold dark:bg-slate-800">{formatJalaliDate(day.toISOString())}</div>)}
      {hours.map((hour) => <React.Fragment key={hour}><div className="border-b p-2 text-center text-xs text-slate-500">{String(hour).padStart(2, '0')}:00</div>{days.map((day) => {
        const dateKey = dayKey(day);
        const slotEvents = events.filter((activity) => {
          const start = activity.dateStart || activity.dateEnd || activity.dateDue || '';
          return start.slice(0, 10) === dateKey && Number(start.slice(11, 13)) === hour;
        });
        return <div key={`${dateKey}-${hour}`} className="min-h-12 border-b border-r p-1" data-testid={`weekly-slot-${dateKey}-${hour}`}>
          {slotEvents.map((activity) => <button type="button" key={activity.id} onClick={() => onSelectActivity?.(activity)} className="mb-1 block w-full truncate rounded bg-emerald-100 px-1 py-1 text-right text-[10px] text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{activity.name}</button>)}
        </div>;
      })}</React.Fragment>)}
    </div>
  </div>;
};
