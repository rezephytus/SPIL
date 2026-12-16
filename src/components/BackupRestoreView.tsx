import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoArchiveOutline,
  IoCheckmarkCircleOutline,
  IoCloudDownloadOutline,
  IoCloudUploadOutline,
  IoDocumentTextOutline,
  IoRefreshOutline,
  IoScanOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import {
  ReportTemplateSettings,
  RolePermissionsMap,
  ScheduleBooking,
  SpilEntry,
  StaffMember,
  ThemeSettings,
  UserProfile,
  VenueSettings,
} from '../types/spil';
import {
  ParsedBookingUploadResult,
  parseBookingUploadFile,
} from '../utils/bookingImport';
import {
  exportBookingsToCsv,
  exportEntriesToCsv,
  exportEntriesToJson,
  formatRupiah,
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
  rolePermissions?: RolePermissionsMap;
  reportTemplate?: ReportTemplateSettings;
  userProfile?: UserProfile;
}

interface BackupRestoreViewProps {
  entries: SpilEntry[];
  bookings: ScheduleBooking[];
  venueSettings: VenueSettings;
  themeSettings: ThemeSettings;
  staffMembers: StaffMember[];
  rolePermissions: RolePermissionsMap;
  reportTemplate: ReportTemplateSettings;
  userProfile: UserProfile;
  onRestoreBackup: (payload: Partial<FullSpilBackupPayload>) => void;
  onImportBookingUpload?: (
    payload: ParsedBookingUploadResult,
    mode: 'merge' | 'replace'
  ) => void;
  onResetSample: () => void;
  onClearAll: () => void;
}

export const BackupRestoreView: React.FC<BackupRestoreViewProps> = ({
  entries,
  bookings,
  venueSettings,
  themeSettings,
  staffMembers,
  rolePermissions,
  reportTemplate,
  userProfile,
  onRestoreBackup,
  onImportBookingUpload,
  onResetSample,
  onClearAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bookingUploadInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(
    null
  );
  const [isScanningUpload, setIsScanningUpload] = useState(false);
  const [uploadImportMode, setUploadImportMode] = useState<'merge' | 'replace'>(
    'merge'
  );
  const [pendingUpload, setPendingUpload] =
    useState<ParsedBookingUploadResult | null>(null);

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
      rolePermissions,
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
          rolePermissions:
            parsed?.rolePermissions &&
            typeof parsed.rolePermissions === 'object'
              ? parsed.rolePermissions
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

  const handleBookingFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatusMessage(null);
    setPendingUpload(null);
    setIsScanningUpload(true);

    try {
      const result = await parseBookingUploadFile(file);
      setPendingUpload(result);
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal memindai file data pemesanan. Pastikan format CSV, Excel, atau PDF valid.',
      });
    } finally {
      setIsScanningUpload(false);
    }
  };

  const handleConfirmBookingImport = () => {
    if (!pendingUpload || !onImportBookingUpload) return;
    onImportBookingUpload(pendingUpload, uploadImportMode);
    const periodText =
      pendingUpload.detectedPeriodMode === 'weekly' ? 'Mingguan' : 'Bulanan';
    setStatusMessage({
      type: 'success',
      text: `Berhasil mengimpor ${pendingUpload.summary.bookingCount} pemesanan dan menyimpan format "${pendingUpload.scannedTemplate.fileName}" ke daftar pilihan Template Report (${periodText}).`,
    });
    setPendingUpload(null);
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

      {/* Upload Data Pemesanan & Scan Format Template (.CSV, .Excel, .PDF) */}
      <section className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Upload Data Pemesanan &amp; Scan Format Template
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Unggah file pemesanan (.CSV, .XLSX, .XLS, atau .PDF). Sistem otomatis membaca jadwal pemakaian sekaligus memindai format layout tabel agar muncul di daftar radio pilihan Template Report (Mingguan / Bulanan).
            </p>
          </div>
          <IoScanOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
        </div>

        <input
          ref={bookingUploadInputRef}
          type="file"
          accept=".csv,.xlsx,.xls,.xlsm,.ods,.pdf"
          onChange={handleBookingFileChange}
          className="hidden"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl p-1 bg-white/90 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/12 gap-1">
            {(
              [
                { id: 'merge' as const, label: 'Gabungkan ke Data Aktif' },
                { id: 'replace' as const, label: 'Ganti Semua Data Lama' },
              ] as const
            ).map((opt) => {
              const active = uploadImportMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setUploadImportMode(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isScanningUpload || !onImportBookingUpload}
            onClick={() => bookingUploadInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] hover:opacity-90 text-[var(--spil-accent-fg)] disabled:opacity-50 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <IoCloudUploadOutline className="w-4 h-4 shrink-0" />
            <span>
              {isScanningUpload
                ? 'Memindai File & Format...'
                : 'Pilih File Pemesanan (.CSV / .Excel / .PDF)'}
            </span>
          </button>
        </div>

        {pendingUpload && (
          <div className="rounded-xl border border-[var(--spil-accent)]/40 bg-[var(--spil-accent-soft)] p-4 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <IoCheckmarkCircleOutline className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {pendingUpload.scannedTemplate.fileName}
                  </span>
                  <span className="text-[10px] font-mono-tabular font-semibold uppercase px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200">
                    {pendingUpload.scannedTemplate.fileExt}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                    Tab {pendingUpload.detectedPeriodMode === 'weekly' ? 'Mingguan' : 'Bulanan'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                  Rentang data: {pendingUpload.summary.dateRangeLabel || '—'} · Struktur terdeteksi:{' '}
                  {pendingUpload.scannedTemplate.rowCount}×{pendingUpload.scannedTemplate.colCount} sel ({pendingUpload.scannedTemplate.formulas.length} rumus)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="rounded-lg bg-white/80 dark:bg-slate-950/55 border border-slate-900/10 dark:border-white/10 p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Total Jadwal
                </div>
                <div className="text-sm font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
                  {pendingUpload.summary.bookingCount}
                </div>
              </div>
              <div className="rounded-lg bg-white/80 dark:bg-slate-950/55 border border-slate-900/10 dark:border-white/10 p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Regular / Mem
                </div>
                <div className="text-sm font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
                  {pendingUpload.summary.regularCount} / {pendingUpload.summary.membershipCount}
                </div>
              </div>
              <div className="rounded-lg bg-white/80 dark:bg-slate-950/55 border border-slate-900/10 dark:border-white/10 p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Free Book
                </div>
                <div className="text-sm font-mono-tabular font-bold text-rose-700 dark:text-rose-300 mt-0.5">
                  {pendingUpload.summary.freeCount}
                </div>
              </div>
              <div className="rounded-lg bg-white/80 dark:bg-slate-950/55 border border-slate-900/10 dark:border-white/10 p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Internal
                </div>
                <div className="text-sm font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
                  {pendingUpload.summary.internalCount}
                </div>
              </div>
              <div className="rounded-lg bg-white/80 dark:bg-slate-950/55 border border-slate-900/10 dark:border-white/10 p-2.5 col-span-2 sm:col-span-1">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Total Nominal
                </div>
                <div className="text-sm font-mono-tabular font-bold text-emerald-700 dark:text-emerald-300 mt-0.5 truncate">
                  {formatRupiah(pendingUpload.summary.totalAmount)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-900/10 dark:border-white/10">
              <span className="text-[11px] text-slate-600 dark:text-slate-300">
                Template layout hasil scan akan otomatis ditambahkan ke radio pilihan di menu{' '}
                <strong className="font-semibold">Template Report</strong>.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingUpload(null)}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBookingImport}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  Impor Pemesanan &amp; Simpan Template
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
