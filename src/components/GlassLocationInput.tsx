import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoCheckmarkOutline,
  IoChevronDownOutline,
  IoLocationOutline,
} from 'react-icons/io5';

interface GlassLocationInputProps {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
}

export const GlassLocationInput: React.FC<GlassLocationInputProps> = ({
  value,
  options,
  onChange,
  placeholder = 'Pilih atau ketik area baru',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return options;
    const matches = options.filter((opt) => opt.toLowerCase().includes(q));
    return matches.length > 0 ? matches : options;
  }, [options, value]);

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

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <IoLocationOutline className="w-4 h-4 text-[var(--spil-accent-text)] absolute left-3 pointer-events-none" />
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            if (!open) setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full pl-9 pr-9 py-2.5 rounded-xl text-sm bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors"
        />
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Tampilkan daftar lokasi"
          className="absolute right-2.5 p-1 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
        >
          <motion.span
            animate={{ rotate: open ? 180 : 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex"
          >
            <IoChevronDownOutline className="w-3.5 h-3.5" />
          </motion.span>
        </button>
      </div>

      <AnimatePresence>
        {open && filtered.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="glass-modal absolute left-0 right-0 mt-1.5 z-50 rounded-xl p-1.5 shadow-xl max-h-48 overflow-y-auto origin-top"
          >
            {filtered.map((loc) => {
              const isSelected = loc === value;
              return (
                <li key={loc}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(loc);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                        : 'text-slate-800 dark:text-slate-200 hover:bg-[var(--spil-accent-soft)]'
                    }`}
                  >
                    <span className="truncate">{loc}</span>
                    {isSelected && (
                      <IoCheckmarkOutline className="w-3.5 h-3.5 shrink-0" />
                    )}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};
