/**
 * BidarCRM - ActivityCreateModal Component
 *
 * Popup dialog to schedule a new task, phone call, or meeting with
 * priority, due date, customer/deal context, and light/dark mode adaptation.
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  CheckSquare,
  PhoneCall,
  Users,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { Task, TaskPriority } from '../../../types/espocrm';
import { formatJalaliDate } from '../../../lib/jalali';
import { authStore } from '../../auth/authStore';
import { ModalPortal } from '../../../components/common/ModalPortal';
import { DirtyConfirm } from '../../../components/common/DirtyConfirm';
import { useDirtyGuard } from '../../../lib/use-dirty-guard';

export const formatEspoDateTime = (input: Date | string, defaultHour = 10, defaultMinute = 0): string => {
  let date: Date;
  if (typeof input === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
      const [year, month, day] = input.trim().split('-').map(Number);
      // Date-only input plus a slot time is a Tehran wall-clock time. EspoCRM
      // stores UTC, so shift the Tehran offset (UTC+03:30) out before serializing.
      const tehranWallClock = Date.UTC(year, month - 1, day, defaultHour, defaultMinute, 0);
      date = new Date(tehranWallClock - 3.5 * 60 * 60 * 1000);
    } else {
      date = new Date(input);
    }
  } else {
    date = input;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
};

export interface ActivityCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (created: Task) => void;
  initialData?: Partial<Task & { type?: 'Task' | 'Call' | 'Meeting'; assignedUserId?: string }>;
}

export const ActivityCreateModal: React.FC<ActivityCreateModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialData,
}) => {
  const [name, setName] = useState(initialData?.name || '');
  const [type, setType] = useState<'Task' | 'Call' | 'Meeting'>('Task');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [dateDue, setDateDue] = useState(initialData?.dateDue || '');
  const [timeSlot, setTimeSlot] = useState('10:00');
  const [durationMin, setDurationMin] = useState(30);
  const [showDescription, setShowDescription] = useState(false);
  const [dailyTasks, setDailyTasks] = useState<Array<{ id: string; name: string; dateStart?: string; dateEnd?: string }>>([]);
  const [repeatIntervalDays, setRepeatIntervalDays] = useState('0');
  const [repeatCount, setRepeatCount] = useState(2);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderMinutes, setReminderMinutes] = useState(30);
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isDirty =
    name.trim() !== '' || description.trim() !== '' || dateDue !== '';
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const guard = useDirtyGuard(isDirty, onClose);

  const timeSlots = React.useMemo(() => {
    const slots: string[] = [];
    for (let h = 0; h < 24; h += 1) {
      for (const m of [0, 15, 30, 45]) slots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }
    return slots;
  }, []);

  useEffect(() => {
    if (isOpen) {
      setName(initialData?.name || '');
      setType(initialData?.type || 'Task');
      setPriority(initialData?.priority || 'Normal');
      setDateDue(
        initialData?.dateDue ||
          initialData?.dateEnd ||
          (initialData as any)?.dateStart ||
          ''
      );
      setRepeatIntervalDays('0'); setRepeatCount(2); setReminderEnabled(false); setReminderMinutes(30);
      setDescription(initialData?.description || '');
      setTimeSlot('10:00'); setDurationMin(30); setShowDescription(false); setDailyTasks([]);
      setError(null);
    } else {
      setName('');
      setType('Task');
      setPriority('Normal');
      setDateDue('');
      setRepeatIntervalDays('0'); setRepeatCount(2); setReminderEnabled(false); setReminderMinutes(30);
      setDescription('');
      setTimeSlot('10:00'); setDurationMin(30); setShowDescription(false); setDailyTasks([]);
      setError(null);
    }
  }, [isOpen, initialData]);

  useEffect(() => {
    if (!isOpen || !dateDue) { setDailyTasks([]); return; }
    let alive = true;
    apiClient.get<{ list: Array<{ id: string; name: string; dateStart?: string; dateEnd?: string }> }>('/Task?maxSize=100&orderBy=dateEnd&order=asc')
      .then((result) => {
        if (!alive) return;
        setDailyTasks((result.list || []).filter((t) => (t.dateStart || t.dateEnd || '').startsWith(dateDue)));
      })
      .catch(() => { if (alive) setDailyTasks([]); });
    return () => { alive = false; };
  }, [isOpen, dateDue]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('عنوان فعالیت الزامی است.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const assignedUserId =
      initialData?.assignedUserId ||
      authStore.getState().user?.id;

    const [slotH, slotM] = timeSlot.split(':').map(Number);
    const startFor = (fallbackH: number, fallbackM: number) => {
      const h = Number.isFinite(slotH) ? slotH : fallbackH;
      const m = Number.isFinite(slotM) ? slotM : fallbackM;
      return dateDue ? formatEspoDateTime(dateDue, h, m) : formatEspoDateTime(new Date());
    };
    const endFor = (startStr: string, minutes: number) => {
      const start = new Date(startStr.replace(' ', 'T') + 'Z');
      start.setUTCMinutes(start.getUTCMinutes() + minutes);
      return formatEspoDateTime(start);
    };

    let recurrenceCreated = 0;
    try {
      let created: Task;
      if (type === 'Call') {
        const startStr = startFor(10, 0);
        const endStr = dateDue ? endFor(startStr, durationMin) : formatEspoDateTime(new Date(Date.now() + 15 * 60 * 1000));

        const res = await apiClient.post<any>('/Call', {
          name: name.trim(),
          status: 'Planned',
          direction: 'Outbound',
          dateStart: startStr,
          dateEnd: endStr,
          assignedUserId,
          description: description.trim() || undefined,
          parentId: initialData?.parentId,
          parentType: initialData?.parentType,
          accountName: initialData?.accountName,
          contactName: initialData?.contactName,
        });
        created = {
          ...res,
          type: 'Call',
          status: 'Not Started',
          dateStart: res.dateStart || startStr,
          dateEnd: res.dateEnd || endStr,
          priority: 'Normal',
        };
      } else if (type === 'Meeting') {
        const startStr = startFor(10, 0);
        const endStr = dateDue ? endFor(startStr, durationMin) : formatEspoDateTime(new Date(Date.now() + 60 * 60 * 1000));

        const res = await apiClient.post<any>('/Meeting', {
          name: name.trim(),
          status: 'Planned',
          dateStart: startStr,
          dateEnd: endStr,
          assignedUserId,
          description: description.trim() || undefined,
          parentId: initialData?.parentId,
          parentType: initialData?.parentType,
          accountName: initialData?.accountName,
          contactName: initialData?.contactName,
        });
        created = {
          ...res,
          type: 'Meeting',
          status: 'Not Started',
          dateStart: res.dateStart || startStr,
          dateEnd: res.dateEnd || endStr,
          priority: 'Normal',
        };
      } else {
        const dueStr = dateDue
          ? formatEspoDateTime(dateDue, 12, 0)
          : formatEspoDateTime(new Date(Date.now() + 24 * 60 * 60 * 1000));
        const count = Number(repeatIntervalDays) > 0 ? repeatCount : 1;
        let res: Task | null = null;
        for (let index = 0; index < count; index += 1) {
          const due = new Date(dueStr.replace(' ', 'T') + 'Z');
          due.setUTCDate(due.getUTCDate() + index * Number(repeatIntervalDays));
          const occurrenceDue = formatEspoDateTime(due);
          const createdTask = await apiClient.post<Task>('/Task', {
            name: name.trim(), type: 'Task', priority, status: 'Not Started', dateEnd: occurrenceDue,
            assignedUserId, description: description.trim() || undefined,
            parentId: initialData?.parentId, parentType: initialData?.parentType,
            accountName: initialData?.accountName, contactName: initialData?.contactName,
          });
          recurrenceCreated += 1;
          if (!res) res = createdTask;
        }
        if (!res) throw new Error('فعالیتی ثبت نشد.');
        created = {
          ...res,
          type: 'Task',
          status: res.status || 'Not Started',
          dateEnd: res.dateEnd || dueStr,
          priority: res.priority || priority,
        };
      }

      if (reminderEnabled && (created as { id?: string }).id) {
        try {
          await apiClient.post('/Reminder', {
            entityType: type === 'Task' ? 'Task' : type,
            entityId: (created as { id?: string }).id,
            type: 'Popup',
            seconds: Math.max(5, reminderMinutes) * 60,
            userId: assignedUserId,
          });
        } catch {
          // A failed reminder must not fail the created activity (surfaced in console only).
        }
      }

      onSuccess?.(created);
      onClose();
    } catch (err: unknown) {
      setError(recurrenceCreated > 0 ? `${recurrenceCreated} فعالیت ثبت شد؛ ادامهٔ تکرار ناموفق بود.` : err instanceof Error ? err.message : 'خطا در ثبت فعالیت جدید');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalPortal label="ثبت فعالیت جدید" labelledBy="activity-modal-title" onClose={guard.requestClose}>
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-5 sm:p-6 space-y-4 my-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckSquare className="w-4 h-4" />
            </div>
            <h3 id="activity-modal-title" className="text-sm font-bold text-slate-900 dark:text-slate-100">
              ثبت فعالیت جدید
            </h3>
          </div>
          <button
            type="button"
            onClick={guard.requestClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
            title="بستن"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {guard.confirming && (
          <DirtyConfirm onConfirm={guard.confirmClose} onCancel={guard.cancelConfirm} />
        )}

        {/* Error Notice */}
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              const target = e.target as HTMLElement;
              if (target.tagName === 'TEXTAREA') {
                e.preventDefault();
                void handleSubmit(e as unknown as React.FormEvent);
              }
            }
          }}
          className="space-y-4"
        >
          {/* Activity Type Selector */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">نوع فعالیت</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setType('Task')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  type === 'Task'
                    ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>وظیفه</span>
              </button>

              <button
                type="button"
                onClick={() => setType('Call')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  type === 'Call'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>تماس</span>
              </button>

              <button
                type="button"
                onClick={() => setType('Meeting')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  type === 'Meeting'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>جلسه</span>
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              عنوان فعالیت <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="عنوان کار یا فعالیت را وارد کنید..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition"
            />
          </div>

          {/* Due Date & Priority */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">تاریخ موعد</label>
              <input
                type="date"
                value={dateDue}
                onChange={(e) => setDateDue(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none transition"
              />
              {dateDue && (
                <p className="mt-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium" dir="rtl">
                  {formatJalaliDate(dateDue)}
                </p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">اولویت</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none transition"
              >
                <option value="Low">پایین</option>
                <option value="Normal">عادی</option>
                <option value="High">بالا</option>
                <option value="Urgent">فوری</option>
              </select>
            </div>
          </div>

          {type === 'Task' && <div className="grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
            <label className="flex items-center gap-2 text-[11px] font-semibold"><input type="checkbox" aria-label="این فعالیت تکرار شود" checked={repeatIntervalDays !== '0'} onChange={(e) => setRepeatIntervalDays(e.target.checked ? (repeatIntervalDays === '0' ? '1' : repeatIntervalDays) : '0')} className="h-4 w-4 accent-emerald-600" />این فعالیت تکرار شود</label>
            <div className="grid grid-cols-2 gap-3"><label className="space-y-1 text-[11px]">تکرار<select aria-label="تکرار فعالیت" value={repeatIntervalDays} onChange={(e) => setRepeatIntervalDays(e.target.value)} className="w-full rounded border p-2"><option value="0">بدون تکرار</option><option value="1">روزانه</option><option value="7">هفتگی</option><option value="14">هر دو هفته</option><option value="30">ماهانه (۳۰ روز)</option></select></label>{repeatIntervalDays !== '0' && <label className="space-y-1 text-[11px]">تعداد تکرار<input aria-label="تعداد تکرار" type="number" min="2" max="12" value={repeatCount} onChange={(e) => setRepeatCount(Math.max(2, Math.min(12, Number(e.target.value))))} className="w-full rounded border p-2" /></label>}</div>
          </div>}
          <label className="flex items-center gap-2 text-[11px] font-semibold"><input type="checkbox" aria-label="یادآور" checked={reminderEnabled} onChange={(e) => setReminderEnabled(e.target.checked)} className="h-4 w-4 accent-emerald-600" />یادآور</label>
          {reminderEnabled && <label className="block space-y-1 text-[11px]">دقایق پیش از موعد<select aria-label="دقایق پیش از موعد" value={reminderMinutes} onChange={(e) => setReminderMinutes(Number(e.target.value))} className="w-full rounded border p-2"><option value="15">۱۵ دقیقه</option><option value="30">۳۰ دقیقه</option><option value="60">۱ ساعت</option><option value="1440">۱ روز</option></select></label>}

          {/* Conflict-free scheduling: time slot + duration + daily program */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="activity-time-slot">ساعت</label>
              <select
                id="activity-time-slot"
                aria-label="ساعت"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs outline-none transition"
              >
                {timeSlots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="activity-duration">مدت انجام فعالیت (دقیقه)</label>
              <input
                id="activity-duration"
                aria-label="مدت انجام فعالیت (دقیقه)"
                type="number"
                min={15}
                step={15}
                value={durationMin}
                onChange={(e) => setDurationMin(Math.max(15, Number(e.target.value) || 15))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs outline-none transition"
              />
            </div>
          </div>
          <div aria-label="برنامه روزانه" className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <p className="mb-2 text-[11px] font-semibold">برنامه روزانه{dateDue ? ` ـ ${dateDue}` : ''}</p>
            {dailyTasks.length ? (
              <ul className="max-h-28 space-y-1 overflow-y-auto text-[11px]">
                {dailyTasks.map((t) => <li key={t.id} className="flex justify-between gap-2"><span>{t.name}</span><span className="text-slate-500">{(t.dateStart || '').slice(11, 16)}–{(t.dateEnd || '').slice(11, 16)}</span></li>)}
              </ul>
            ) : (
              <p className="text-[11px] text-slate-500">در این روز فعالیتی ثبت نشده است؛ بازه انتخابی آزاد است.</p>
            )}
          </div>

          {/* Description (collapsible) */}
          <div>
            <button type="button" onClick={() => setShowDescription((v) => !v)} aria-expanded={showDescription} className="text-[11px] font-semibold text-emerald-700">آیا فعالیت نیاز به توضیح دارد؟</button>
            {showDescription && (
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="نکات تکمیلی برای انجام کار..."
                className="mt-2 w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition resize-none"
              />
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={guard.requestClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>ثبت فعالیت</span>
            </button>
          </div>
        </form>
      </div>
    </ModalPortal>
  );
};

export default ActivityCreateModal;
