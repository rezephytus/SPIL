import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { IoChevronDownOutline } from 'react-icons/io5';
import { MEMBERSHIP_DAYS } from '../types/spil';

interface GlassDaysDropdownProps {
  selectedDays: string[];
  onChange: (days: string[]) => void;
  ariaLabel?: string;
}

export const GlassDaysDropdown: React.FC<GlassDaysDropdownProps> = ({
  selectedDays,
  onChange,
  ariaLabel = 'Pilih hari membership',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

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

  const toggleDay = (day: string) => {
    const next = selectedDays.includes(day)
      ? selectedDays.filter((d) => d !== day)
      : MEMBERSHIP_DAYS.filter(
          (d) => d === day || selectedDays.includes(d)
        );
    onChange([...next]);
  };

  const displayLabel =
    selectedDays.length === 0
      ? 'Pilih hari main'
      : selectedDays.length <= 2
        ? selectedDays.join(', ')
        : `${selectedDays.slice(0, 2).join(', ')} +${selectedDays.length - 2}`;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full inline-flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border transition-colors cursor-pointer ${
          open
            ? 'border-[var(--spil-accent)]'
            : 'border-slate-900/12 dark:border-white/14 hover:border-[var(--spil-accent)]'
        }`}
      >
        <span
          className={`truncate ${
            selectedDays.length === 0
              ? 'text-xs text-slate-400 dark:text-slate-500'
              : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {displayLabel}
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="inline-flex shrink-0 text-slate-500 dark:text-slate-400"
        >
          <IoChevronDownOutline className="w-4 h-4" />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="glass-modal absolute left-0 right-0 min-w-[190px] mt-1.5 z-50 rounded-2xl p-2 shadow-xl origin-top space-y-1"
          >
            {MEMBERSHIP_DAYS.map((day) => {
              const checked = selectedDays.includes(day);
              return (
                <label
                  key={day}
                  className={`flex items-center justify-center px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer select-none border ${
                    checked
                      ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold'
                      : 'border-transparent text-slate-800 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDay(day)}
                    className="sr-only"
                  />
                  <span>{day}</span>
                </label>
              );
            })}

            <div className="pt-1.5 mt-1 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[11px] font-semibold text-[var(--spil-accent-text)] hover:underline cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
