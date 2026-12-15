import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoCalendarOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
} from 'react-icons/io5';
import { formatTanggal, getLocalIsoDate } from '../utils/format';

interface GlassDatePickerProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (value: string) => void;
  ariaLabel?: string;
  allowEmpty?: boolean;
  placeholder?: string;
  align?: 'left' | 'right';
}

interface PopoverPosition {
  left: number;
  width: number;
  placement: 'top' | 'bottom';
  top?: number;
  bottom?: number;
  maxHeight: number;
}

const POPOVER_DESIRED_WIDTH = 288; // w-72
const POPOVER_ESTIMATED_HEIGHT = 350;
const VIEWPORT_PADDING = 8;

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTH_NAMES = [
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

function parseIso(iso: string): { year: number; month: number; day: number } {
  const parts = iso.split('-').map(Number);
  if (parts.length === 3 && !parts.some(isNaN)) {
    return { year: parts[0], month: parts[1] - 1, day: parts[2] };
  }
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
  };
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export const GlassDatePicker: React.FC<GlassDatePickerProps> = ({
  value,
  onChange,
  ariaLabel = 'Pilih tanggal',
  allowEmpty = false,
  placeholder = 'Pilih tanggal',
  align = 'right',
}) => {
  const [open, setOpen] = useState(false);
  const initial = parseIso(value);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [position, setPosition] = useState<PopoverPosition | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const computePosition = useCallback((): PopoverPosition | null => {
    const trigger = triggerRef.current;
    if (!trigger) return null;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const width = Math.min(POPOVER_DESIRED_WIDTH, vw - VIEWPORT_PADDING * 2);
    const measuredHeight =
      popoverRef.current?.offsetHeight || POPOVER_ESTIMATED_HEIGHT;

    const spaceBelow = vh - rect.bottom - VIEWPORT_PADDING;
    const spaceAbove = rect.top - VIEWPORT_PADDING;
    const openUpward =
      spaceBelow < measuredHeight && spaceAbove > spaceBelow;

    const rawLeft = align === 'left' ? rect.left : rect.right - width;
    const left = Math.max(
      VIEWPORT_PADDING,
      Math.min(rawLeft, vw - width - VIEWPORT_PADDING)
    );

    if (openUpward) {
      return {
        left,
        width,
        placement: 'top',
        bottom: Math.max(VIEWPORT_PADDING, vh - rect.top + 6),
        maxHeight: Math.max(220, spaceAbove - 6),
      };
    }

    return {
      left,
      width,
      placement: 'bottom',
      top: Math.max(VIEWPORT_PADDING, rect.bottom + 6),
      maxHeight: Math.max(220, spaceBelow - 6),
    };
  }, [align]);

  useEffect(() => {
    const parsed = parseIso(value);
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
  }, [value, open]);

  useLayoutEffect(() => {
    if (!open) return;
    setPosition(computePosition());
  }, [open, viewYear, viewMonth, computePosition]);

  useEffect(() => {
    if (!open) return;

    const handleReposition = () => {
      setPosition(computePosition());
    };

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };

    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, computePosition]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(d);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const todayIso = getLocalIsoDate(0);

  const handleToggle = () => {
    if (!open) {
      setPosition(computePosition());
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={handleToggle}
        className={`w-full inline-flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-mono-tabular bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border text-slate-900 dark:text-slate-100 transition-colors cursor-pointer ${
          open
            ? 'border-[var(--spil-accent)]'
            : 'border-slate-900/12 dark:border-white/14 hover:border-[var(--spil-accent)]'
        }`}
      >
        <span
          className={
            value
              ? 'truncate text-left'
              : 'font-sans text-xs text-slate-400 dark:text-slate-500 truncate text-left'
          }
        >
          {value ? formatTanggal(value) : placeholder}
        </span>
        <IoCalendarOutline className="w-4 h-4 text-[var(--spil-accent-text)] shrink-0" />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && position && (
              <motion.div
                ref={popoverRef}
                initial={{
                  opacity: 0,
                  y: position.placement === 'top' ? 6 : -6,
                  scale: 0.97,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: position.placement === 'top' ? 6 : -6,
                  scale: 0.97,
                }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  position: 'fixed',
                  left: position.left,
                  top: position.top,
                  bottom: position.bottom,
                  width: position.width,
                  maxHeight: position.maxHeight,
                  transformOrigin:
                    position.placement === 'top'
                      ? align === 'left'
                        ? 'bottom left'
                        : 'bottom right'
                      : align === 'left'
                        ? 'top left'
                        : 'top right',
                }}
                className="glass-modal z-[70] rounded-2xl p-3.5 shadow-xl overflow-y-auto"
              >
                {/* Month / Year Header */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    aria-label="Bulan sebelumnya"
                    className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-[var(--spil-accent-soft)] transition-colors cursor-pointer"
                  >
                    <IoChevronBackOutline className="w-4 h-4" />
                  </button>
                  <span className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {MONTH_NAMES[viewMonth]} {viewYear}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    aria-label="Bulan berikutnya"
                    className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-[var(--spil-accent-soft)] transition-colors cursor-pointer"
                  >
                    <IoChevronForwardOutline className="w-4 h-4" />
                  </button>
                </div>

                {/* Day names */}
                <div className="grid grid-cols-7 gap-1 mb-1.5">
                  {DAY_NAMES.map((day) => (
                    <div
                      key={day}
                      className="text-center text-[10px] font-semibold text-slate-500 dark:text-slate-400 py-1"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                {/* Day grid */}
                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map((day, idx) => {
                    if (day === null) {
                      return <div key={`empty-${idx}`} className="h-8" />;
                    }
                    const iso = toIso(viewYear, viewMonth, day);
                    const isSelected = iso === value;
                    const isToday = iso === todayIso;

                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => {
                          onChange(iso);
                          setOpen(false);
                        }}
                        className={`h-8 rounded-lg text-xs font-mono-tabular transition-colors cursor-pointer flex items-center justify-center ${
                          isSelected
                            ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-bold'
                            : isToday
                              ? 'border border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold hover:bg-[var(--spil-accent-soft)]'
                              : 'text-slate-800 dark:text-slate-200 hover:bg-[var(--spil-accent-soft)]'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>

                {/* Footer Today & Clear shortcuts */}
                <div className="mt-3 pt-2.5 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onChange(todayIso);
                      setOpen(false);
                    }}
                    className="text-[11px] font-semibold text-[var(--spil-accent-text)] hover:underline cursor-pointer"
                  >
                    Hari Ini
                  </button>
                  <div className="flex items-center gap-3">
                    {allowEmpty && value && (
                      <button
                        type="button"
                        onClick={() => {
                          onChange('');
                          setOpen(false);
                        }}
                        className="text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Kosongkan
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
