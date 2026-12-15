import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { IoCloseOutline, IoLogOutOutline } from 'react-icons/io5';

interface LogoutConfirmModalProps {
  isOpen: boolean;
  operatorName: string;
  venueName: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  isOpen,
  operatorName,
  venueName,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="spil-logout-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[var(--spil-blur,8px)]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="spil-logout-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCancel();
          }}
        >
          <motion.div
            key="spil-logout-card"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="glass-modal w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-900/10 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <IoLogOutOutline className="w-4 h-4" />
                </div>
                <h2
                  id="spil-logout-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Konfirmasi Logout
                </h2>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label="Tutup konfirmasi logout"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <IoCloseOutline className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-2">
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                Keluar dari sesi aktif{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {operatorName}
                </span>{' '}
                di{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {venueName}
                </span>
                ? Seluruh data lokal tetap tersimpan aman di perangkat ini.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-900/10 dark:border-white/10">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500 hover:bg-rose-600 text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <IoLogOutOutline className="w-4 h-4" />
                Ya, Logout
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
