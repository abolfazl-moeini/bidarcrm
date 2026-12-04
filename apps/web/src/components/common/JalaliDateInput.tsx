import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  PERSIAN_MONTH_NAMES,
  getJalaliMonthLength,
  getJalaliParts,
  isIranHoliday,
  jalaliDateToIsoDate,
  jalaliToGregorian,
  toJalaliDateString,
  toPersianDigits,
} from '../../lib/jalali';
import { toEnglishDigits } from '../../lib/iran-format';

const SHORT_WEEKDAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;

export interface JalaliDateInputProps {
  value: string;
  onChange: (value: string) => void;
  /** 'jalali' emits YYYY/MM/DD (Shamsi ASCII), 'iso' emits YYYY-MM-DD (Gregorian ISO) */
  format?: 'jalali' | 'iso';
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatShamsiAscii(y: number, m: number, d: number): string {
  return `${y}/${pad2(m)}/${pad2(d)}`;
}

function parseToJalaliParts(
  value: string,
  format: 'jalali' | 'iso',
): { year: number; month: number; day: number } | null {
  if (!value || !value.trim()) return null;
  const ascii = toEnglishDigits(value.trim());

  // Check ISO YYYY-MM-DD
  const isoMatch = ascii.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const gy = Number(isoMatch[1]);
    const gm = Number(isoMatch[2]);
    const gd = Number(isoMatch[3]);
    if (gy >= 1900 && gy <= 2100 && gm >= 1 && gm <= 12 && gd >= 1 && gd <= 31) {
      return getJalaliParts(new Date(Date.UTC(gy, gm - 1, gd, 12, 0, 0)));
    }
  }

  // Check Jalali YYYY/MM/DD
  const jMatch = ascii.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (jMatch) {
    const jy = Number(jMatch[1]);
    const jm = Number(jMatch[2]);
    const jd = Number(jMatch[3]);
    if (jy >= 1300 && jy <= 1500 && jm >= 1 && jm <= 12 && jd >= 1 && jd <= getJalaliMonthLength(jy, jm)) {
      return { year: jy, month: jm, day: jd };
    }
  }

  if (format === 'iso') {
    const d = new Date(ascii);
    if (!isNaN(d.getTime())) return getJalaliParts(d);
  }
  return null;
}

function getFirstWeekdayOfJalaliMonth(jy: number, jm: number): number {
  const [gy, gm, gd] = jalaliToGregorian(jy, jm, 1);
  const utcDay = new Date(Date.UTC(gy, gm - 1, gd, 12, 0, 0)).getUTCDay();
  // JS: Sun=0..Sat=6 -> Persian: Sat=0, Sun=1, ..., Fri=6
  return (utcDay + 1) % 7;
}

export const JalaliDateInput: React.FC<JalaliDateInputProps> = ({
  value,
  onChange,
  format = 'jalali',
  placeholder = '۱۴۰۵/۰۱/۰۱',
  ariaLabel,
  id,
  className = '',
  disabled = false,
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const containerRef = useRef<HTMLDivElement>(null);

  const today = useMemo(() => getJalaliParts(new Date()), []);
  const selected = useMemo(() => parseToJalaliParts(value, format), [value, format]);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState<number>(selected?.year ?? today.year);
  const [viewMonth, setViewMonth] = useState<number>(selected?.month ?? today.month);

  useEffect(() => {
    if (selected) {
      setViewYear(selected.year);
      setViewMonth(selected.month);
    }
  }, [selected?.year, selected?.month]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const emitSelection = (jy: number, jm: number, jd: number) => {
    const shamsi = formatShamsiAscii(jy, jm, jd);
    if (format === 'iso') {
      const iso = jalaliDateToIsoDate(shamsi);
      if (iso) onChange(iso);
    } else {
      onChange(toPersianDigits(shamsi));
    }
    setOpen(false);
  };

  const handleManualInput = (raw: string) => {
    if (!raw.trim()) {
      onChange('');
      return;
    }
    if (format === 'iso') {
      const ascii = toEnglishDigits(raw.trim());
      if (/^\d{4}-\d{2}-\d{2}$/.test(ascii)) {
        onChange(ascii);
        return;
      }
      const iso = jalaliDateToIsoDate(ascii);
      if (iso) {
        onChange(iso);
        return;
      }
    }
    onChange(raw);
  };

  const displayValue = useMemo(() => {
    if (!value) return '';
    if (format === 'iso' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
      const jalali = toJalaliDateString(`${value.trim()}T12:00:00Z`);
      return jalali || value;
    }
    return value;
  }, [value, format]);

  const monthDays = getJalaliMonthLength(viewYear, viewMonth);
  const startOffset = getFirstWeekdayOfJalaliMonth(viewYear, viewMonth);

  const prevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const pickToday = () => emitSelection(today.year, today.month, today.day);

  const pickTomorrow = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const parts = getJalaliParts(tomorrow);
    emitSelection(parts.year, parts.month, parts.day);
  };

  return (
    <div ref={containerRef} className="relative inline-flex w-full items-center" dir="rtl">
      <input
        id={inputId}
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        value={displayValue}
        disabled={disabled}
        placeholder={placeholder}
        onFocus={() => !disabled && setOpen(true)}
        onChange={(e) => handleManualInput(e.target.value)}
        className={`w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition ${className}`}
      />
      {value && !disabled ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="پاک کردن تاریخ"
          className="absolute left-7 p-0.5 text-slate-400 hover:text-rose-500 transition cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      ) : null}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-label="باز کردن تقویم شمسی"
        className="absolute left-2 p-1 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition cursor-pointer"
      >
        <Calendar className="w-3.5 h-3.5" />
      </button>

      {open && !disabled && (
        <div
          role="dialog"
          aria-label="تقویم شمسی"
          className="absolute right-0 top-full mt-1.5 z-50 w-64 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-xl text-slate-800 dark:text-slate-100"
        >
          {/* Header: Month & Year Navigation */}
          <div className="flex items-center justify-between gap-1 mb-2.5">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="ماه قبل"
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <span>{PERSIAN_MONTH_NAMES[viewMonth - 1]}</span>
              <span className="font-mono text-slate-500 dark:text-slate-400">{toPersianDigits(viewYear)}</span>
            </div>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="ماه بعد"
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold text-slate-400 dark:text-slate-500 mb-1">
            {SHORT_WEEKDAYS.map((wd, idx) => (
              <div key={wd} className={idx === 6 ? 'text-rose-500 dark:text-rose-400' : ''}>
                {wd}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {Array.from({ length: startOffset }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}
            {Array.from({ length: monthDays }, (_, i) => i + 1).map((day) => {
              const isSelected =
                selected?.year === viewYear && selected?.month === viewMonth && selected?.day === day;
              const isToday =
                today.year === viewYear && today.month === viewMonth && today.day === day;
              const holiday = isIranHoliday(viewYear, viewMonth, day);

              return (
                <button
                  key={day}
                  type="button"
                  title={holiday.title}
                  onClick={() => emitSelection(viewYear, viewMonth, day)}
                  className={`h-7 w-7 mx-auto rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center justify-center ${
                    isSelected
                      ? 'bg-emerald-600 text-white font-bold shadow-sm'
                      : isToday
                        ? 'border border-emerald-500 text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-50 dark:hover:bg-emerald-500/10'
                        : holiday.isHoliday
                          ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {toPersianDigits(day)}
                </button>
              );
            })}
          </div>

          {/* Quick Pick Footer */}
          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={pickToday}
                className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 font-medium cursor-pointer"
              >
                امروز
              </button>
              <button
                type="button"
                onClick={pickTomorrow}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                فردا
              </button>
            </div>
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="text-slate-400 hover:text-rose-500 cursor-pointer"
              >
                پاک کردن
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default JalaliDateInput;
