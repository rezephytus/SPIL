import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoCalendarOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
} from 'react-icons/io5';
import { formatBulanTahun, getLocalIsoMonth } from '../utils/format';

interface GlassMonthPickerProps {
  value: string; // YYYY-MM
  onChange: (value: string) => void;
  ariaLabel?: string;
  align?: 'left' | 'right';
}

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

function parseYearMonth(ym: string): { year: number; month: number } {
  const parts = ym.split('-').map(Number);
  if (parts.length >= 2 && !parts.some(isNaN)) {
    return { year: parts[0], month: parts[1] - 1 };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

function toYearMonth(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export const GlassMonthPicker: React.FC<GlassMonthPickerProps> = ({
  value,
  onChange,
  ariaLabel = 'Pilih bulan membership',
  align = 'left',
}) => {
  const [open, setOpen] = useState(false);
  const initial = parseYearMonth(value);
  const [viewYear, setViewYear] = useState(initial.year);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const parsed = parseYearMonth(value);
    setViewYear(parsed.year);
  }, [value, open]);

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

  const currentMonthStr = getLocalIsoMonth();
  const selected = parseYearMonth(value);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full inline-flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border text-slate-900 dark:text-slate-100 transition-colors cursor-pointer ${
          open
            ? 'border-[var(--spil-accent)]'
            : 'border-slate-900/12 dark:border-white/14 hover:border-[var(--spil-accent)]'
        }`}
      >
        <span className="truncate">{formatBulanTahun(value)}</span>
        <IoCalendarOutline className="w-4 h-4 text-[var(--spil-accent-text)] shrink-0" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`glass-modal absolute mt-1.5 z-50 w-64 rounded-2xl p-3.5 shadow-xl ${
              align === 'left'
                ? 'left-0 origin-top-left'
                : 'right-0 origin-top-right'
            }`}
          >
            {/* Year Header */}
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
                onClick={() => setViewYear((y) => y + 1)}
                aria-label="Tahun berikutnya"
                className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-[var(--spil-accent-soft)] transition-colors cursor-pointer"
              >
                <IoChevronForwardOutline className="w-4 h-4" />
              </button>
            </div>

            {/* 12 Months Grid */}
            <div className="grid grid-cols-3 gap-1.5">
              {MONTH_NAMES_SHORT.map((mName, mIdx) => {
                const ym = toYearMonth(viewYear, mIdx);
                const isSelected =
                  viewYear === selected.year && mIdx === selected.month;
                const isCurrentMonth = ym === currentMonthStr;

                return (
                  <button
                    key={mName}
                    type="button"
                    onClick={() => {
                      onChange(ym);
                      setOpen(false);
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                        : isCurrentMonth
                          ? 'border border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold hover:bg-[var(--spil-accent-soft)]'
                          : 'text-slate-800 dark:text-slate-200 hover:bg-[var(--spil-accent-soft)]'
                    }`}
                  >
                    {mName}
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div className="mt-3 pt-2.5 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onChange(currentMonthStr);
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
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
