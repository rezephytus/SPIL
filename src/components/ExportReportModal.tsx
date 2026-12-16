import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoCheckmarkOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
  IoCloseOutline,
  IoDocumentTextOutline,
  IoDownloadOutline,
  IoGridOutline,
  IoImageOutline,
  IoStatsChartOutline,
} from 'react-icons/io5';
import {
  ReportTemplateSettings,
  ScheduleBooking,
  SpilEntry,
} from '../types/spil';
import { formatRupiah } from '../utils/format';
import {
  ExportFormat,
  ExportOrientation,
  ExportPaperSize,
  ExportRangeMode,
  getUploadedTemplateForRange,
  PAPER_DIMENSIONS_MM,
  prepareReportData,
  runReportExport,
} from '../utils/reportExport';

interface ExportReportModalProps {
  isOpen: boolean;
  entries: SpilEntry[];
  bookings: ScheduleBooking[];
  venueName: string;
  initialRangeMode: ExportRangeMode;
  initialPeriodOffset: number;
  reportTemplate?: ReportTemplateSettings;
  preparedByName?: string;
  onClose: () => void;
}

const FORMAT_OPTIONS: {
  id: ExportFormat;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'pdf', label: 'PDF', desc: 'Dokumen cetak', icon: IoDocumentTextOutline },
  { id: 'csv', label: 'CSV', desc: 'Data mentah', icon: IoGridOutline },
  { id: 'excel', label: 'Excel', desc: 'Workbook .xlsx', icon: IoStatsChartOutline },
  { id: 'png', label: 'PNG', desc: 'Gambar ringkas', icon: IoImageOutline },
];

const PAPER_SIZES: ExportPaperSize[] = ['a4', 'a5', 'letter', 'f4'];

export const ExportReportModal: React.FC<ExportReportModalProps> = ({
  isOpen,
  entries,
  bookings,
  venueName,
  initialRangeMode,
  initialPeriodOffset,
  reportTemplate,
  preparedByName,
  onClose,
}) => {
  const [rangeMode, setRangeMode] = useState<ExportRangeMode>(initialRangeMode);
  const [periodOffset, setPeriodOffset] = useState<number>(initialPeriodOffset);
  const [format, setFormat] = useState<ExportFormat>(
    reportTemplate?.defaultFormat ?? 'pdf'
  );
  const [paperSize, setPaperSize] = useState<ExportPaperSize>(
    reportTemplate?.defaultPaperSize ?? 'a4'
  );
  const [orientation, setOrientation] = useState<ExportOrientation>(
    reportTemplate?.defaultOrientation ?? 'portrait'
  );
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setRangeMode(initialRangeMode);
    setPeriodOffset(initialPeriodOffset);
    if (reportTemplate) {
      setFormat(reportTemplate.defaultFormat);
      setPaperSize(reportTemplate.defaultPaperSize);
      setOrientation(reportTemplate.defaultOrientation);
    }
    setIsExporting(false);
  }, [isOpen, initialRangeMode, initialPeriodOffset, reportTemplate]);

  useEffect(() => {
    if (!isOpen) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const previewData = useMemo(
    () => prepareReportData(entries, bookings, rangeMode, periodOffset),
    [entries, bookings, rangeMode, periodOffset]
  );

  const paperSupported = format === 'pdf' || format === 'png';
  const activeUploadedTemplate = getUploadedTemplateForRange(
    reportTemplate,
    rangeMode
  );

  const handleConfirmExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await runReportExport({
        entries,
        bookings,
        venueName,
        config: {
          rangeMode,
          periodOffset,
          format,
          paperSize,
          orientation,
        },
        template: reportTemplate,
        preparedByName,
      });
      onClose();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="spil-export-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[var(--spil-blur,8px)] overscroll-none"
          role="dialog"
          aria-modal="true"
          aria-labelledby="spil-export-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
        >
          <motion.div
            key="spil-export-card"
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="glass-modal w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-900/10 dark:border-white/10">
              <div>
                <h2
                  id="spil-export-title"
                  className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
                >
                  Konfirmasi Export Laporan
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {venueName} · Pilih rentang waktu, format file, dan ukuran kertas
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup popup export"
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <IoCloseOutline className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5 overflow-y-auto overscroll-contain flex-1">
              {/* 1. Range Report: Mingguan / Bulanan + Period Navigator */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Range Report
                  </label>
                  <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                    {previewData.entries.length} transaksi ·{' '}
                    {previewData.schedules.length} jadwal
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/90 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/10">
                  {(
                    [
                      { id: 'weekly', label: 'Mingguan' },
                      { id: 'monthly', label: 'Bulanan' },
                    ] as const
                  ).map((tab) => {
                    const active = rangeMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setRangeMode(tab.id);
                          setPeriodOffset(0);
                        }}
                        className={`relative py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'text-[var(--spil-accent-fg)] font-semibold'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="export-range-pill"
                            transition={{
                              type: 'spring',
                              stiffness: 420,
                              damping: 32,
                            }}
                            className="absolute inset-0 rounded-lg bg-[var(--spil-accent)] shadow-sm"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Period Stepper */}
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/75 dark:bg-slate-950/45 border border-slate-900/10 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setPeriodOffset((p) => p - 1)}
                    aria-label={
                      rangeMode === 'weekly'
                        ? 'Minggu sebelumnya'
                        : 'Bulan sebelumnya'
                    }
                    className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-[var(--spil-accent-soft)] transition-colors cursor-pointer shrink-0"
                  >
                    <IoChevronBackOutline className="w-4 h-4" />
                  </button>

                  <span className="font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 text-center truncate">
                    {previewData.rangeTitle}
                  </span>

                  <button
                    type="button"
                    onClick={() => setPeriodOffset((p) => Math.min(0, p + 1))}
                    disabled={periodOffset >= 0}
                    aria-label={
                      rangeMode === 'weekly'
                        ? 'Minggu berikutnya'
                        : 'Bulan berikutnya'
                    }
                    className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-[var(--spil-accent-soft)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
                  >
                    <IoChevronForwardOutline className="w-4 h-4" />
                  </button>
                </div>

                {activeUploadedTemplate?.enabled && (
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium truncate px-1">
                    Template {rangeMode === 'weekly' ? 'Mingguan' : 'Bulanan'}{' '}
                    aktif: {activeUploadedTemplate.fileName}
                  </div>
                )}
              </div>

              {/* 2. Ringkasan Data yang Akan Di-Export */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-white/75 dark:bg-slate-950/45 border border-slate-900/10 dark:border-white/10">
                  <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Pemasukan
                  </div>
                  <div className="mt-1 text-xs sm:text-sm font-mono-tabular font-bold text-emerald-700 dark:text-emerald-300 truncate">
                    {formatRupiah(previewData.totalIncome)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/75 dark:bg-slate-950/45 border border-slate-900/10 dark:border-white/10">
                  <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Pengeluaran
                  </div>
                  <div className="mt-1 text-xs sm:text-sm font-mono-tabular font-bold text-rose-600 dark:text-rose-400 truncate">
                    {formatRupiah(previewData.totalExpense)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/75 dark:bg-slate-950/45 border border-slate-900/10 dark:border-white/10">
                  <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Saldo Bersih
                  </div>
                  <div className="mt-1 text-xs sm:text-sm font-mono-tabular font-bold text-[var(--spil-accent-text)] truncate">
                    {formatRupiah(previewData.netBalance)}
                  </div>
                </div>
              </div>

              {/* 3. Format Export */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Format Export
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {FORMAT_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = format === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormat(opt.id)}
                        className={`flex flex-col items-center justify-center gap-1 px-2.5 py-2.5 rounded-xl border text-center transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)]'
                            : 'bg-white/85 dark:bg-slate-950/55 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-semibold leading-none">
                          {opt.label}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-none">
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Ukuran Kertas & Orientasi */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Ukuran Kertas & Orientasi
                  </label>
                  {!paperSupported && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Khusus format PDF & PNG
                    </span>
                  )}
                </div>

                <div
                  className={`space-y-2.5 transition-opacity ${
                    paperSupported ? '' : 'opacity-45 pointer-events-none'
                  }`}
                >
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {PAPER_SIZES.map((size) => {
                      const info = PAPER_DIMENSIONS_MM[size];
                      const active = paperSize === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setPaperSize(size)}
                          className={`px-2.5 py-2 rounded-xl border text-center transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)]'
                              : 'bg-white/85 dark:bg-slate-950/55 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)]'
                          }`}
                        >
                          <div className="text-xs font-semibold">{info.label}</div>
                          <div className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                            {info.sublabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'portrait', label: 'Portrait (Tegak)' },
                        { id: 'landscape', label: 'Landscape (Mendatar)' },
                      ] as const
                    ).map((ori) => {
                      const active = orientation === ori.id;
                      return (
                        <button
                          key={ori.id}
                          type="button"
                          onClick={() => setOrientation(ori.id)}
                          className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold'
                              : 'bg-white/85 dark:bg-slate-950/55 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)]'
                          }`}
                        >
                          {ori.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Confirm Actions */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-900/10 dark:border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <motion.button
                type="button"
                disabled={isExporting}
                onClick={handleConfirmExport}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--spil-accent)] hover:opacity-95 text-[var(--spil-accent-fg)] disabled:opacity-50 transition-opacity cursor-pointer whitespace-nowrap"
              >
                {isExporting ? (
                  <>
                    <IoCheckmarkOutline className="w-4 h-4" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <IoDownloadOutline className="w-4 h-4" />
                    <span>
                      Export {FORMAT_OPTIONS.find((f) => f.id === format)?.label}
                    </span>
                  </>
                )}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
