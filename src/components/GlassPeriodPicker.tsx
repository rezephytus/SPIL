import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoChevronBackOutline,
  IoChevronDownOutline,
  IoChevronForwardOutline,
} from 'react-icons/io5';
import { getMondayOfWeek } from '../utils/format';
import { PeriodMode } from './CashflowChart';

interface GlassPeriodPickerProps {
  period: PeriodMode;
  periodOffset: number;
  label: string;
  onSelectOffset: (nextOffset: number) => void;
}

const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const MONTH_NAMES_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getWeekOffsetForDate(date: Date, today: Date): number {
  const targetMonday = getMondayOfWeek(date);
  const currentMonday = getMondayOfWeek(today);
  return Math.round(
    (targetMonday.getTime() - currentMonday.getTime()) / (7 * 86_400_000)
  );
}

export const GlassPeriodPicker: React.FC<GlassPeriodPickerProps> = ({
  period,
  periodOffset,
  label,
  onSelectOffset,
}) => {
  const [open, setOpen] = useState(false);
  const [hoveredWeekOffset, setHoveredWeekOffset] = useState<number | null>(
    null
  );
  const containerRef = useRef<HTMLDivElement | null>(null);

  const today = useMemo(() => startOfDay(new Date()), []);
  const currentMonday = useMemo(() => getMondayOfWeek(today), [today]);

  // View year/month for weekly calendar or view year for monthly grid
  const [viewYear, setViewYear] = useState<number>(() => today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => today.getMonth());

  useEffect(() => {
    if (!open) return;
    if (period === 'weekly') {
      const targetMonday = new Date(currentMonday);
      targetMonday.setDate(targetMonday.getDate() + periodOffset * 7);
      setViewYear(targetMonday.getFullYear());
      setViewMonth(targetMonday.getMonth());
    } else {
      const target = new Date(
        today.getFullYear(),
        today.getMonth() + periodOffset,
        1
      );
      setViewYear(target.getFullYear());
      setViewMonth(target.getMonth());
    }
  }, [open, period, periodOffset, today, currentMonday]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const jsDay = new Date(viewYear, viewMonth, 1).getDay();
    const firstDayOfWeek = (jsDay + 6) % 7; // Monday = 0 ... Sunday = 6
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (Date | null)[] = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(new Date(viewYear, viewMonth, d));
    }
    return cells;
  }, [viewYear, viewMonth]);

  const activeMonthlyTarget = useMemo(() => {
    const t = new Date(today.getFullYear(), today.getMonth() + periodOffset, 1);
    return { year: t.getFullYear(), month: t.getMonth() };
  }, [today, periodOffset]);

  const handlePrevCalendarMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextCalendarMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const isFutureCalMonth =
    viewYear > today.getFullYear() ||
    (viewYear === today.getFullYear() && viewMonth >= today.getMonth());

  return (
    <div ref={containerRef} className="relative inline-flex justify-center">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Pilih periode tertentu"
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-mono-tabular text-slate-600 dark:text-slate-400 hover:text-[var(--spil-accent-text)] transition-colors cursor-pointer whitespace-nowrap"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={label}
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
          >
            {label}
          </motion.span>
        </AnimatePresence>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="inline-flex shrink-0"
        >
          <IoChevronDownOutline className="w-3 h-3" />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onMouseLeave={() => setHoveredWeekOffset(null)}
            className="glass-modal absolute top-full left-0 sm:left-auto sm:right-0 mt-2 z-50 w-72 rounded-2xl p-3.5 shadow-xl origin-top"
          >
            {period === 'weekly' ? (
              <>
                {/* Weekly Picker Header */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <button
                    type="button"
                    onClick={handlePrevCalendarMonth}
                    aria-label="Bulan sebelumnya"
                    className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-[var(--spil-accent-soft)] transition-colors cursor-pointer"
                  >
                    <IoChevronBackOutline className="w-4 h-4" />
                  </button>
                  <span className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {MONTH_NAMES_LONG[viewMonth]} {viewYear}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextCalendarMonth}
                    disabled={isFutureCalMonth}
                    aria-label="Bulan berikutnya"
                    className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-[var(--spil-accent-soft)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  >
                    <IoChevronForwardOutline className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 mb-1">
                  {DAY_NAMES.map((day) => (
                    <div
                      key={day}
                      className="text-center text-[10px] font-semibold text-slate-500 dark:text-slate-400 py-1"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map((cellDate, idx) => {
                    if (!cellDate) {
                      return <div key={`empty-${idx}`} className="h-8" />;
                    }
                    const cellWeekOffset = getWeekOffsetForDate(
                      cellDate,
                      today
                    );
                    const isFutureWeek = cellWeekOffset > 0;
                    const isActiveRange =
                      !isFutureWeek && cellWeekOffset === periodOffset;
                    const isHoveredRange =
                      !isFutureWeek &&
                      hoveredWeekOffset !== null &&
                      cellWeekOffset === hoveredWeekOffset;
                    const isToday = toIsoDate(cellDate) === toIsoDate(today);

                    return (
                      <button
                        key={toIsoDate(cellDate)}
                        type="button"
                        disabled={isFutureWeek}
                        onMouseEnter={() => {
                          if (!isFutureWeek) {
                            setHoveredWeekOffset(cellWeekOffset);
                          }
                        }}
                        onClick={() => {
                          onSelectOffset(cellWeekOffset);
                          setOpen(false);
                        }}
                        className={`h-8 rounded-lg text-xs font-mono-tabular transition-colors flex items-center justify-center ${
                          isFutureWeek
                            ? 'text-slate-400/50 dark:text-slate-600 cursor-not-allowed'
                            : isActiveRange
                              ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold cursor-pointer'
                              : isHoveredRange
                                ? 'bg-[var(--spil-accent-soft)] text-[var(--spil-accent-text)] font-medium cursor-pointer'
                                : isToday
                                  ? 'border border-[var(--spil-accent)] text-[var(--spil-accent-text)] cursor-pointer'
                                  : 'text-slate-800 dark:text-slate-200 hover:bg-[var(--spil-accent-soft)] cursor-pointer'
                        }`}
                      >
                        {cellDate.getDate()}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectOffset(0);
                      setOpen(false);
                    }}
                    className="text-[11px] font-semibold text-[var(--spil-accent-text)] hover:underline cursor-pointer"
                  >
                    Minggu Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* Monthly Picker Header (Year Stepper) */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => y - 1)}
                    aria-label="Tahun sebelumnya"
                    className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-[var(--spil-accent-soft)] transition-colors cursor-pointer"
                  >
                    <IoChevronBackOutline className="w-4 h-4" />
                  </button>
                  <span className="font-display text-xs font-semibold font-mono-tabular text-slate-900 dark:text-slate-100">
                    {viewYear}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setViewYear((y) => Math.min(today.getFullYear(), y + 1))
                    }
                    disabled={viewYear >= today.getFullYear()}
                    aria-label="Tahun berikutnya"
                    className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-[var(--spil-accent-soft)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  >
                    <IoChevronForwardOutline className="w-4 h-4" />
                  </button>
                </div>

                {/* 12 Months Grid */}
                <div className="grid grid-cols-3 gap-1.5">
                  {MONTH_NAMES_SHORT.map((mName, mIdx) => {
                    const isFuture =
                      viewYear > today.getFullYear() ||
                      (viewYear === today.getFullYear() &&
                        mIdx > today.getMonth());
                    const isSelected =
                      viewYear === activeMonthlyTarget.year &&
                      mIdx === activeMonthlyTarget.month;

                    return (
                      <button
                        key={mName}
                        type="button"
                        disabled={isFuture}
                        onClick={() => {
                          const offset =
                            (viewYear - today.getFullYear()) * 12 +
                            (mIdx - today.getMonth());
                          onSelectOffset(offset);
                          setOpen(false);
                        }}
                        className={`py-2 px-2 rounded-xl text-xs font-medium transition-colors ${
                          isFuture
                            ? 'text-slate-400/50 dark:text-slate-600 cursor-not-allowed'
                            : isSelected
                              ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold cursor-pointer'
                              : 'text-slate-800 dark:text-slate-200 hover:bg-[var(--spil-accent-soft)] cursor-pointer'
                        }`}
                      >
                        {mName}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectOffset(0);
                      setOpen(false);
                    }}
                    className="text-[11px] font-semibold text-[var(--spil-accent-text)] hover:underline cursor-pointer"
                  >
                    Bulan Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
