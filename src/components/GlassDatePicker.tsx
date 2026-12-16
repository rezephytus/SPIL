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
  IoCloseOutline,
} from 'react-icons/io5';
import {
  formatTanggal,
  formatTanggalPendek,
  getLocalIsoDate,
} from '../utils/format';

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

    const width = Math.min(
      Math.max(POPOVER_DESIRED_WIDTH, Math.round(rect.width)),
      vw - VIEWPORT_PADDING * 2
    );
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
        className={`w-full inline-flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-mono-tabular bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border text-slate-900 dark:text-slate-100 transition-colors cursor-pointer ${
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

interface GlassMultiDatePickerProps {
  values: string[]; // Sorted YYYY-MM-DD[]
  onChange: (values: string[]) => void;
  ariaLabel?: string;
  placeholder?: string;
  align?: 'left' | 'right';
}

export const GlassMultiDatePicker: React.FC<GlassMultiDatePickerProps> = ({
  values,
  onChange,
  ariaLabel = 'Pilih beberapa tanggal',
  placeholder = 'Pilih 1 atau beberapa tanggal',
  align = 'left',
}) => {
  const [open, setOpen] = useState(false);
  const initial = parseIso(values[0] ?? '');
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [position, setPosition] = useState<PopoverPosition | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const sortedValues = useMemo(
    () => Array.from(new Set(values)).sort((a, b) => a.localeCompare(b)),
    [values]
  );

  const computePosition = useCallback((): PopoverPosition | null => {
    const trigger = triggerRef.current;
    if (!trigger) return null;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const width = Math.min(
      Math.max(POPOVER_DESIRED_WIDTH, Math.round(rect.width)),
      vw - VIEWPORT_PADDING * 2
    );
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

  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (open && !prevOpenRef.current) {
      const parsed = parseIso(sortedValues[0] ?? '');
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
    prevOpenRef.current = open;
  }, [open, sortedValues]);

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

  const toggleDate = (iso: string) => {
    if (sortedValues.includes(iso)) {
      onChange(sortedValues.filter((d) => d !== iso));
    } else {
      onChange([...sortedValues, iso].sort((a, b) => a.localeCompare(b)));
    }
  };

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

  const displayLabel =
    sortedValues.length === 0
      ? placeholder
      : sortedValues.length === 1
        ? formatTanggal(sortedValues[0])
        : `${sortedValues.length} tanggal dipilih (${sortedValues
            .slice(0, 2)
            .map(formatTanggalPendek)
            .join(', ')}${sortedValues.length > 2 ? ', …' : ''})`;

  return (
    <div ref={containerRef} className="relative space-y-2">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={handleToggle}
        className={`w-full inline-flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-mono-tabular bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border text-slate-900 dark:text-slate-100 transition-colors cursor-pointer ${
          open
            ? 'border-[var(--spil-accent)]'
            : 'border-slate-900/12 dark:border-white/14 hover:border-[var(--spil-accent)]'
        }`}
      >
        <span
          className={
            sortedValues.length > 0
              ? sortedValues.length === 1
                ? 'truncate text-left'
                : 'font-sans font-medium text-xs sm:text-sm truncate text-left'
              : 'font-sans text-xs text-slate-400 dark:text-slate-500 truncate text-left'
          }
        >
          {displayLabel}
        </span>
        <IoCalendarOutline className="w-4 h-4 text-[var(--spil-accent-text)] shrink-0" />
      </button>

      {sortedValues.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {sortedValues.map((iso) => (
            <span
              key={iso}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono-tabular font-medium bg-[var(--spil-accent-soft)] border border-[var(--spil-accent)]/40 text-[var(--spil-accent-text)]"
            >
              <span>{formatTanggalPendek(iso)}</span>
              <button
                type="button"
                aria-label={`Hapus tanggal ${formatTanggal(iso)}`}
                onClick={() => toggleDate(iso)}
                className="p-0.5 rounded hover:bg-slate-900/10 dark:hover:bg-white/15 transition-colors cursor-pointer"
              >
                <IoCloseOutline className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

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
                <div className="flex items-center justify-between gap-2 mb-2.5">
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

                {/* Day grid (multi-toggle) */}
                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map((day, idx) => {
                    if (day === null) {
                      return <div key={`empty-${idx}`} className="h-8" />;
                    }
                    const iso = toIso(viewYear, viewMonth, day);
                    const isSelected = sortedValues.includes(iso);
                    const isToday = iso === todayIso;

                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => toggleDate(iso)}
                        aria-pressed={isSelected}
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

                {/* Footer Multi-date Actions */}
                <div className="mt-3 pt-2.5 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (!sortedValues.includes(todayIso)) {
                          onChange(
                            [...sortedValues, todayIso].sort((a, b) =>
                              a.localeCompare(b)
                            )
                          );
                        }
                      }}
                      className="text-[11px] font-semibold text-[var(--spil-accent-text)] hover:underline cursor-pointer"
                    >
                      + Hari Ini
                    </button>
                    {sortedValues.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onChange([])}
                        className="text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Selesai{sortedValues.length > 0 ? ` (${sortedValues.length})` : ''}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
