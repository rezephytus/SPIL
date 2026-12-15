import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoArchiveOutline,
  IoCloudDownloadOutline,
  IoCloudUploadOutline,
  IoDocumentTextOutline,
  IoRefreshOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import {
  ReportTemplateSettings,
  ScheduleBooking,
  SpilEntry,
  StaffMember,
  ThemeSettings,
  UserProfile,
  VenueSettings,
} from '../types/spil';
import {
  exportBookingsToCsv,
  exportEntriesToCsv,
  exportEntriesToJson,
  getLocalIsoDate,
} from '../utils/format';

export interface FullSpilBackupPayload {
  app: string;
  version: number;
  exportedAt: string;
  entries: SpilEntry[];
  bookings?: ScheduleBooking[];
  venueSettings?: VenueSettings;
  themeSettings?: ThemeSettings;
  staffMembers?: StaffMember[];
  reportTemplate?: ReportTemplateSettings;
  userProfile?: UserProfile;
}

interface BackupRestoreViewProps {
  entries: SpilEntry[];
  bookings: ScheduleBooking[];
  venueSettings: VenueSettings;
  themeSettings: ThemeSettings;
  staffMembers: StaffMember[];
  reportTemplate: ReportTemplateSettings;
  userProfile: UserProfile;
  onRestoreBackup: (payload: Partial<FullSpilBackupPayload>) => void;
  onResetSample: () => void;
  onClearAll: () => void;
}

export const BackupRestoreView: React.FC<BackupRestoreViewProps> = ({
  entries,
  bookings,
  venueSettings,
  themeSettings,
  staffMembers,
  reportTemplate,
  userProfile,
  onRestoreBackup,
  onResetSample,
  onClearAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(
    null
  );

  const handleDownloadFullBackup = () => {
    const payload: FullSpilBackupPayload = {
      app: 'SPIL — System Pencatatan Income Lapangan',
      version: 2,
      exportedAt: new Date().toISOString(),
      entries,
      bookings,
      venueSettings,
      themeSettings,
      staffMembers,
      reportTemplate,
      userProfile,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `spil-full-backup-${getLocalIsoDate()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusMessage({
      type: 'success',
      text: `Cadangan lengkap (${entries.length} transaksi & ${bookings.length} jadwal) berhasil diunduh.`,
    });
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const rawEntries = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.entries)
            ? parsed.entries
            : null;

        if (!rawEntries) {
          setStatusMessage({
            type: 'error',
            text: 'Format file JSON tidak valid. Pastikan file berasal dari cadangan SPIL.',
          });
          return;
        }

        const validEntries: SpilEntry[] = rawEntries.filter(
          (item: unknown): item is SpilEntry =>
            typeof item === 'object' &&
            item !== null &&
            typeof (item as SpilEntry).title === 'string' &&
            typeof (item as SpilEntry).amount === 'number' &&
            ((item as SpilEntry).type === 'income' ||
              (item as SpilEntry).type === 'expense')
        );

        const validBookings: ScheduleBooking[] | undefined = Array.isArray(
          parsed?.bookings
        )
          ? parsed.bookings.filter(
              (item: unknown): item is ScheduleBooking =>
                typeof item === 'object' &&
                item !== null &&
                typeof (item as ScheduleBooking).bookerName === 'string' &&
                Array.isArray((item as ScheduleBooking).courts)
            )
          : undefined;

        onRestoreBackup({
          entries: validEntries,
          bookings: validBookings,
          venueSettings:
            parsed?.venueSettings && typeof parsed.venueSettings === 'object'
              ? parsed.venueSettings
              : undefined,
          themeSettings:
            parsed?.themeSettings && typeof parsed.themeSettings === 'object'
              ? parsed.themeSettings
              : undefined,
          staffMembers: Array.isArray(parsed?.staffMembers)
            ? parsed.staffMembers
            : undefined,
          reportTemplate:
            parsed?.reportTemplate && typeof parsed.reportTemplate === 'object'
              ? parsed.reportTemplate
              : undefined,
          userProfile:
            parsed?.userProfile && typeof parsed.userProfile === 'object'
              ? parsed.userProfile
              : undefined,
        });

        setStatusMessage({
          type: 'success',
          text: validBookings
            ? `Berhasil memulihkan ${validEntries.length} transaksi, ${validBookings.length} jadwal, dan pengaturan aplikasi.`
            : `Berhasil memulihkan ${validEntries.length} catatan transaksi dari file cadangan.`,
        });
      } catch {
        setStatusMessage({
          type: 'error',
          text: 'Gagal membaca file JSON. Periksa kembali isi berkas Anda.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Status Summary */}
      <section className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Backup and Restore
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Cadangkan seluruh data transaksi, jadwal, staf, dan pengaturan venue atau pulihkan dari file JSON
            </p>
          </div>
          <IoArchiveOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
        </div>

        <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Transaksi Keuangan
            </div>
            <div className="text-base font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
              {entries.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Jadwal Lapangan
            </div>
            <div className="text-base font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
              {bookings.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Data Staf
            </div>
            <div className="text-base font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
              {staffMembers.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Preset Diskon
            </div>
            <div className="text-base font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
              {venueSettings.discountPresets.length}
            </div>
          </div>
        </div>
      </section>

      <AnimatePresence>
        {statusMessage && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`px-4 py-3 rounded-xl text-xs font-medium border ${
              statusMessage.type === 'success'
                ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)]'
                : 'bg-rose-500/15 border-rose-500/35 text-rose-800 dark:text-rose-300'
            }`}
          >
            {statusMessage.text}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Backup Section */}
        <section className="glass-surface rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Unduh Cadangan &amp; Ekspor Data
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Simpan cadangan lengkap aplikasi (JSON) atau ekspor tabel siap olah (CSV)
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={handleDownloadFullBackup}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] hover:opacity-90 text-[var(--spil-accent-fg)] transition-opacity cursor-pointer whitespace-nowrap sm:col-span-2"
            >
              <IoCloudDownloadOutline className="w-4 h-4 shrink-0" />
              Unduh Full Backup Lengkap (.JSON)
            </button>

            <button
              type="button"
              onClick={() => exportEntriesToCsv(entries)}
              disabled={entries.length === 0}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 hover:border-[var(--spil-accent)] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
            >
              <IoDocumentTextOutline className="w-4 h-4 shrink-0" />
              Ekspor Transaksi (.CSV)
            </button>

            <button
              type="button"
              onClick={() => exportBookingsToCsv(bookings)}
              disabled={bookings.length === 0}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 hover:border-[var(--spil-accent)] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
            >
              <IoDocumentTextOutline className="w-4 h-4 shrink-0" />
              Ekspor Jadwal (.CSV)
            </button>

            <button
              type="button"
              onClick={() => exportEntriesToJson(entries)}
              disabled={entries.length === 0}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 hover:border-[var(--spil-accent)] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap sm:col-span-2"
            >
              <IoCloudDownloadOutline className="w-4 h-4 shrink-0" />
              Unduh Backup Transaksi Saja (.JSON)
            </button>
          </div>
        </section>

        {/* Restore & Reset Section */}
        <section className="glass-surface rounded-2xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Pulihkan Data (Restore) &amp; Reset
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Impor file JSON cadangan SPIL sebelumnya atau kembalikan ke data awal
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <IoCloudUploadOutline className="w-4 h-4 shrink-0" />
                Pulihkan Backup (.JSON)
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileImport}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => setConfirmAction('reset')}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <IoRefreshOutline className="w-4 h-4 shrink-0" />
                Muat Contoh Data
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Ingin memulai pembukuan dari nol tanpa data contoh?
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {confirmAction ? (
                <motion.div
                  key="confirm-actions"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                  className="flex items-center gap-2"
                >
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    {confirmAction === 'clear'
                      ? 'Hapus seluruh data lokal?'
                      : 'Muat ulang contoh data?'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmAction === 'clear') {
                        onClearAll();
                        setStatusMessage({
                          type: 'success',
                          text: 'Semua catatan transaksi dan jadwal lokal telah dikosongkan.',
                        });
                      } else {
                        onResetSample();
                        setStatusMessage({
                          type: 'success',
                          text: 'Data contoh SPIL berhasil dimuat ulang.',
                        });
                      }
                      setConfirmAction(null);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500 text-white hover:bg-rose-600 cursor-pointer whitespace-nowrap"
                  >
                    Ya, Lanjutkan
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
                  >
                    Batal
                  </button>
                </motion.div>
              ) : (
                <motion.button
                  key="clear-trigger"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                  type="button"
                  onClick={() => setConfirmAction('clear')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <IoTrashOutline className="w-4 h-4" />
                  Kosongkan Semua Data
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </section>
      </div>
    </div>
  );
};
