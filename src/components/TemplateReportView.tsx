import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  IoCalendarOutline,
  IoCloudUploadOutline,
  IoCopyOutline,
  IoDocumentTextOutline,
  IoDownloadOutline,
  IoLockClosedOutline,
  IoRefreshOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import {
  DEFAULT_REPORT_TEMPLATE,
  ReportTemplateSettings,
  UploadedFormulaRole,
  UploadedReportTemplate,
  VenueSettings,
} from '../types/spil';
import { PAPER_DIMENSIONS_MM } from '../utils/reportExport';
import { saveReportTemplate } from '../utils/storage';
import {
  analyzeUploadedReportTemplate,
  refreshTemplateSheetSelection,
} from '../utils/templateAnalyzer';

interface TemplateReportViewProps {
  template: ReportTemplateSettings;
  venueSettings: VenueSettings;
  onChange: (next: ReportTemplateSettings) => void;
  onOpenExport: () => void;
}

type UploadPeriodSlot = 'weekly' | 'monthly';

const FORMULA_ROLE_LABEL: Record<UploadedFormulaRole, string> = {
  total_income: 'Perkiraan: Total Pemasukan',
  total_expense: 'Perkiraan: Total Pengeluaran',
  net_balance: 'Perkiraan: Saldo Bersih',
  tx_count: 'Perkiraan: Jumlah Transaksi',
  schedule_count: 'Perkiraan: Jumlah Jadwal',
  formula_only: 'Rumus Excel Asli',
};

function inchesToMmText(inches: number): string {
  return `${(inches * 25.4).toFixed(1)} mm`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const TemplateReportView: React.FC<TemplateReportViewProps> = ({
  template,
  venueSettings,
  onChange,
  onOpenExport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetSlotRef = useRef<UploadPeriodSlot>('weekly');
  const [activeSlot, setActiveSlot] = useState<UploadPeriodSlot>(() => {
    if (template.weeklyUploadedTemplate && !template.monthlyUploadedTemplate) {
      return 'weekly';
    }
    if (template.monthlyUploadedTemplate && !template.weeklyUploadedTemplate) {
      return 'monthly';
    }
    return template.defaultRangeMode === 'weekly' ? 'weekly' : 'monthly';
  });
  const [parsingSlot, setParsingSlot] = useState<UploadPeriodSlot | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showSheetPreview, setShowSheetPreview] = useState(true);

  const weeklyUploaded = template.weeklyUploadedTemplate ?? null;
  const monthlyUploaded = template.monthlyUploadedTemplate ?? null;
  const activeUploaded =
    activeSlot === 'weekly' ? weeklyUploaded : monthlyUploaded;

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl text-sm bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors';

  const compactInputClass =
    'w-full px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular bg-white/85 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors';

  const updateSlotTemplate = (
    slot: UploadPeriodSlot,
    nextUploaded: UploadedReportTemplate | null
  ) => {
    const nextSettings: ReportTemplateSettings = {
      ...template,
      weeklyUploadedTemplate:
        slot === 'weekly' ? nextUploaded : weeklyUploaded,
      monthlyUploadedTemplate:
        slot === 'monthly' ? nextUploaded : monthlyUploaded,
      uploadedTemplate: null,
    };
    onChange(nextSettings);
  };

  const triggerSlotUpload = (slot: UploadPeriodSlot) => {
    uploadTargetSlotRef.current = slot;
    setActiveSlot(slot);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const targetSlot = uploadTargetSlotRef.current;
    setUploadError(null);
    setParsingSlot(targetSlot);
    try {
      const parsed = await analyzeUploadedReportTemplate(file);
      const nextSettings: ReportTemplateSettings = {
        ...template,
        headerTitle: parsed.detectedHeaderTitle || template.headerTitle,
        subHeaderText: parsed.detectedSubHeader ?? template.subHeaderText,
        footerNote: parsed.detectedFooterNote || template.footerNote,
        defaultPaperSize:
          parsed.detectedPaperSize ?? template.defaultPaperSize,
        defaultOrientation:
          parsed.detectedOrientation ?? template.defaultOrientation,
        defaultFormat:
          parsed.fileExt === 'csv'
            ? 'csv'
            : parsed.fileExt === 'xlsx' ||
                parsed.fileExt === 'xlsm' ||
                parsed.fileExt === 'xls' ||
                parsed.fileExt === 'ods'
              ? 'excel'
              : template.defaultFormat,
        weeklyUploadedTemplate:
          targetSlot === 'weekly' ? parsed : weeklyUploaded,
        monthlyUploadedTemplate:
          targetSlot === 'monthly' ? parsed : monthlyUploaded,
        uploadedTemplate: null,
      };
      if (!saveReportTemplate(nextSettings)) {
        setUploadError(
          'Penyimpanan browser penuh untuk menyimpan kedua template. Gunakan file yang lebih ringkas atau hapus salah satu template.'
        );
        return;
      }
      onChange(nextSettings);
      setActiveSlot(targetSlot);
      setShowSheetPreview(true);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca file template. Pastikan file Excel/CSV valid.'
      );
    } finally {
      setParsingSlot(null);
    }
  };

  const handleDuplicateToOtherSlot = (fromSlot: UploadPeriodSlot) => {
    const source = fromSlot === 'weekly' ? weeklyUploaded : monthlyUploaded;
    if (!source) return;
    const toSlot: UploadPeriodSlot =
      fromSlot === 'weekly' ? 'monthly' : 'weekly';
    const cloned: UploadedReportTemplate = {
      ...source,
      id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      uploadedAt: Date.now(),
    };
    const nextSettings: ReportTemplateSettings = {
      ...template,
      weeklyUploadedTemplate:
        toSlot === 'weekly' ? cloned : weeklyUploaded,
      monthlyUploadedTemplate:
        toSlot === 'monthly' ? cloned : monthlyUploaded,
      uploadedTemplate: null,
    };
    if (!saveReportTemplate(nextSettings)) {
      setUploadError(
        'Penyimpanan browser tidak cukup untuk menyalin template ke slot lainnya.'
      );
      return;
    }
    setUploadError(null);
    onChange(nextSettings);
    setActiveSlot(toSlot);
  };

  const toggleItems: {
    key: keyof Pick<
      ReportTemplateSettings,
      | 'includeSummaryCards'
      | 'includeTransactions'
      | 'includeSchedules'
      | 'includeDiscountDetails'
      | 'showSignatures'
    >;
    label: string;
    desc: string;
  }[] = [
    {
      key: 'includeSummaryCards',
      label: 'Kartu Ringkasan Saldo',
      desc: 'Tampilkan total pemasukan, pengeluaran, dan saldo bersih',
    },
    {
      key: 'includeTransactions',
      label: 'Tabel Transaksi Keuangan',
      desc: 'Sertakan daftar pemasukan & pengeluaran pada periode',
    },
    {
      key: 'includeSchedules',
      label: 'Tabel Jadwal & Reservasi',
      desc: 'Sertakan daftar jadwal main lapangan pada periode',
    },
    {
      key: 'includeDiscountDetails',
      label: 'Rincian Diskon & Catatan',
      desc: 'Tampilkan nominal/persentase diskon dan keterangannya',
    },
    {
      key: 'showSignatures',
      label: 'Kolom Tanda Tangan (PDF/PNG)',
      desc: 'Tambahkan blok tanda tangan pengesahan di bagian bawah laporan',
    },
  ];

  const slotCards: {
    id: UploadPeriodSlot;
    title: string;
    subtitle: string;
    data: UploadedReportTemplate | null;
  }[] = [
    {
      id: 'weekly',
      title: 'Template Mingguan',
      subtitle: 'Dipakai saat export laporan Mingguan',
      data: weeklyUploaded,
    },
    {
      id: 'monthly',
      title: 'Template Bulanan',
      subtitle: 'Dipakai saat export laporan Bulanan',
      data: monthlyUploaded,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Konfigurasi Template */}
        <section className="glass-surface rounded-2xl p-6 space-y-5 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Template Report
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Upload template terpisah untuk laporan Mingguan &amp; Bulanan untuk menyalin margin, kolom, baris, serta rumus asli
              </p>
            </div>
            <IoDocumentTextOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
          </div>

          {/* Upload Template Report — 2 Bagian (Mingguan & Bulanan) */}
          <div className="rounded-xl border border-slate-900/12 dark:border-white/14 bg-white/70 dark:bg-slate-950/40 p-4 space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.xlsm,.ods,.csv"
              onChange={handleFileChange}
              className="hidden"
            />

            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <IoCloudUploadOutline className="w-4 h-4 text-[var(--spil-accent-text)]" />
                <span>Upload Template Report (Mingguan &amp; Bulanan)</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Pilih bagian Mingguan atau Bulanan untuk mengunggah file (.xlsx, .xls, .csv) dan menjaga margin, kolom, baris, serta rumusnya tetap utuh
              </p>
            </div>

            {/* Two Slot Cards: Mingguan & Bulanan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {slotCards.map((slot) => {
                const isSelected = activeSlot === slot.id;
                const isParsingThis = parsingSlot === slot.id;
                const slotData = slot.data;
                return (
                  <div
                    key={slot.id}
                    onClick={() => setActiveSlot(slot.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveSlot(slot.id);
                      }
                    }}
                    className={`rounded-xl border p-3.5 space-y-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)]'
                        : 'bg-white/45 dark:bg-slate-950/45 border-slate-900/10 dark:border-white/12 hover:border-[var(--spil-accent)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          <IoCalendarOutline className="w-3.5 h-3.5 text-[var(--spil-accent-text)] shrink-0" />
                          <span className="truncate">{slot.title}</span>
                        </div>
                        <div className="text-[10.5px] text-slate-600 dark:text-slate-400 mt-0.5">
                          {slot.subtitle}
                        </div>
                      </div>
                      {slotData && (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                            slotData.enabled
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-900/10 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {slotData.enabled ? 'Aktif' : 'Nonaktif'}
                        </span>
                      )}
                    </div>

                    {slotData ? (
                      <div className="text-[11px] space-y-0.5">
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {slotData.fileName}
                        </div>
                        <div className="font-mono-tabular text-[10px] text-slate-600 dark:text-slate-400">
                          {formatFileSize(slotData.fileSize)} ·{' '}
                          {slotData.formulas.length} rumus ·{' '}
                          {slotData.rowCount}×{slotData.colCount}
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                        Belum ada template diunggah
                      </div>
                    )}

                    <div
                      className="flex items-center gap-2 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        disabled={parsingSlot !== null}
                        onClick={() => triggerSlotUpload(slot.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer whitespace-nowrap"
                      >
                        <IoCloudUploadOutline className="w-3.5 h-3.5" />
                        {isParsingThis
                          ? 'Memproses...'
                          : slotData
                            ? 'Ganti File'
                            : 'Upload'}
                      </motion.button>

                      {slotData && (
                        <button
                          type="button"
                          onClick={() => {
                            setUploadError(null);
                            updateSlotTemplate(slot.id, null);
                          }}
                          title={`Hapus ${slot.title}`}
                          className="inline-flex items-center justify-center p-1.5 rounded-lg text-xs border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                        >
                          <IoTrashOutline className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {uploadError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {uploadError}
              </div>
            )}

            {/* Inspector for Selected Slot (Mingguan or Bulanan) */}
            {activeUploaded ? (
              <div className="space-y-4 pt-3 border-t border-slate-900/10 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--spil-accent-text)]">
                      Pengaturan{' '}
                      {activeSlot === 'weekly'
                        ? 'Template Mingguan'
                        : 'Template Bulanan'}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {activeUploaded.fileName}
                    </div>
                    <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                      {formatFileSize(activeUploaded.fileSize)} ·{' '}
                      {activeUploaded.sheetNames.length} sheet ·{' '}
                      {activeUploaded.formulas.length} rumus terdeteksi
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDuplicateToOtherSlot(activeSlot)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border border-slate-900/12 dark:border-white/14 bg-white/40 dark:bg-slate-950/50 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <IoCopyOutline className="w-3.5 h-3.5" />
                      <span>
                        {activeSlot === 'weekly'
                          ? 'Salin ke Bulanan'
                          : 'Salin ke Mingguan'}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={activeUploaded.enabled}
                      onClick={() =>
                        updateSlotTemplate(activeSlot, {
                          ...activeUploaded,
                          enabled: !activeUploaded.enabled,
                        })
                      }
                      className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        activeUploaded.enabled
                          ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)]'
                          : 'bg-white/85 dark:bg-slate-950/60 border-slate-900/12 dark:border-white/14 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span>
                        {activeUploaded.enabled ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={activeUploaded.lockOriginalLayout}
                      onClick={() =>
                        updateSlotTemplate(activeSlot, {
                          ...activeUploaded,
                          lockOriginalLayout:
                            !activeUploaded.lockOriginalLayout,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        activeUploaded.lockOriginalLayout
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                          : 'bg-white/85 dark:bg-slate-950/60 border-slate-900/12 dark:border-white/14 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <IoLockClosedOutline className="w-3.5 h-3.5" />
                      <span>Kunci Margin &amp; Ukuran Asli</span>
                    </button>
                  </div>
                </div>

                {/* Sheet selector if multiple sheets */}
                {activeUploaded.sheetNames.length > 1 && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Sheet Utama yang Dipakai
                    </label>
                    <select
                      value={activeUploaded.targetSheetName}
                      onChange={(e) =>
                        updateSlotTemplate(
                          activeSlot,
                          refreshTemplateSheetSelection(
                            activeUploaded,
                            e.target.value
                          )
                        )
                      }
                      className={compactInputClass}
                    >
                      {activeUploaded.sheetNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Exact Margins & Layout Dimensions Readout */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div className="rounded-lg bg-white/50 dark:bg-slate-900/50 border border-slate-900/8 dark:border-white/10 p-2">
                    <div className="text-slate-500 dark:text-slate-400">
                      Margin Atas / Bawah
                    </div>
                    <div className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {inchesToMmText(activeUploaded.margins.top)} /{' '}
                      {inchesToMmText(activeUploaded.margins.bottom)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/50 dark:bg-slate-900/50 border border-slate-900/8 dark:border-white/10 p-2">
                    <div className="text-slate-500 dark:text-slate-400">
                      Margin Kiri / Kanan
                    </div>
                    <div className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {inchesToMmText(activeUploaded.margins.left)} /{' '}
                      {inchesToMmText(activeUploaded.margins.right)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/50 dark:bg-slate-900/50 border border-slate-900/8 dark:border-white/10 p-2">
                    <div className="text-slate-500 dark:text-slate-400">
                      Baris × Kolom
                    </div>
                    <div className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {activeUploaded.rowCount} × {activeUploaded.colCount} (
                      {activeUploaded.mergeCount} merge)
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/50 dark:bg-slate-900/50 border border-slate-900/8 dark:border-white/10 p-2">
                    <div className="text-slate-500 dark:text-slate-400">
                      Ukuran Kolom / Baris
                    </div>
                    <div className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {activeUploaded.colWidthsCount} kol ·{' '}
                      {activeUploaded.rowHeightsCount} brs
                    </div>
                  </div>
                </div>

                {/* Perkiraan Rumus Terdeteksi */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                      Perkiraan Rumus Asli ({activeUploaded.formulas.length})
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Sel rumus otomatis dilindungi &amp; tidak ditimpa saat Export
                    </span>
                  </div>

                  {activeUploaded.formulas.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-900/15 dark:border-white/15 px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
                      Tidak ada rumus (=SUM, =COUNT, dll.) yang terdeteksi di file ini.
                    </div>
                  ) : (
                    <div className="max-h-40 overflow-y-auto divide-y divide-slate-900/8 dark:divide-white/8 rounded-lg border border-slate-900/10 dark:border-white/10 bg-white/40 dark:bg-slate-950/40">
                      {activeUploaded.formulas.map((f, idx) => (
                        <div
                          key={`${f.sheetName}-${f.cellRef}-${idx}`}
                          className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <span className="font-mono-tabular font-semibold text-[var(--spil-accent-text)] mr-2">
                              {f.sheetName}!{f.cellRef}
                            </span>
                            <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                              {f.label}
                            </span>
                            <span className="ml-2 text-[10px] text-slate-500 dark:text-slate-400">
                              ({FORMULA_ROLE_LABEL[f.inferredRole]})
                            </span>
                          </div>
                          <code className="font-mono-tabular text-[10px] text-slate-700 dark:text-slate-300 bg-white/75 dark:bg-white/10 px-1.5 py-0.5 rounded shrink-0 max-w-[180px] truncate">
                            {f.formula}
                          </code>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Pemetaan Sel Ringkasan & Baris Data Tabel */}
                <div className="space-y-2.5 pt-2 border-t border-slate-900/10 dark:border-white/10">
                  <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                    Penyesuaian Pemetaan Sel &amp; Tabel (
                    {activeSlot === 'weekly' ? 'Mingguan' : 'Bulanan'})
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                        Sel Nama Venue
                      </label>
                      <input
                        type="text"
                        value={activeUploaded.summaryBindings.venueNameCell}
                        onChange={(e) =>
                          updateSlotTemplate(activeSlot, {
                            ...activeUploaded,
                            summaryBindings: {
                              ...activeUploaded.summaryBindings,
                              venueNameCell: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        placeholder="Mis. B2"
                        className={compactInputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                        Sel Periode
                      </label>
                      <input
                        type="text"
                        value={activeUploaded.summaryBindings.periodRangeCell}
                        onChange={(e) =>
                          updateSlotTemplate(activeSlot, {
                            ...activeUploaded,
                            summaryBindings: {
                              ...activeUploaded.summaryBindings,
                              periodRangeCell: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        placeholder="Mis. B3"
                        className={compactInputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                        Sel Pemasukan
                      </label>
                      <input
                        type="text"
                        value={activeUploaded.summaryBindings.totalIncomeCell}
                        onChange={(e) =>
                          updateSlotTemplate(activeSlot, {
                            ...activeUploaded,
                            summaryBindings: {
                              ...activeUploaded.summaryBindings,
                              totalIncomeCell: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        placeholder="Mis. D5"
                        className={compactInputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                        Sel Pengeluaran
                      </label>
                      <input
                        type="text"
                        value={activeUploaded.summaryBindings.totalExpenseCell}
                        onChange={(e) =>
                          updateSlotTemplate(activeSlot, {
                            ...activeUploaded,
                            summaryBindings: {
                              ...activeUploaded.summaryBindings,
                              totalExpenseCell: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        placeholder="Mis. D6"
                        className={compactInputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                        Sel Saldo Bersih
                      </label>
                      <input
                        type="text"
                        value={activeUploaded.summaryBindings.netBalanceCell}
                        onChange={(e) =>
                          updateSlotTemplate(activeSlot, {
                            ...activeUploaded,
                            summaryBindings: {
                              ...activeUploaded.summaryBindings,
                              netBalanceCell: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        placeholder="Mis. D7"
                        className={compactInputClass}
                      />
                    </div>
                  </div>

                  {activeUploaded.tableMappings.length > 0 && (
                    <div className="space-y-1.5">
                      {activeUploaded.tableMappings.map((tbl, idx) => (
                        <div
                          key={`${tbl.sheetName}-${tbl.section}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/40 dark:bg-slate-950/40 border border-slate-900/10 dark:border-white/10 px-3 py-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Tabel{' '}
                              {tbl.section === 'transactions'
                                ? 'Transaksi'
                                : 'Jadwal'}
                            </span>{' '}
                            <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                              ({tbl.sheetName} · Header baris {tbl.headerRow} ·{' '}
                              {tbl.columns.length} kolom)
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <label className="text-[10px] text-slate-500 dark:text-slate-400">
                              Mulai Baris:
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={500}
                              value={tbl.dataStartRow}
                              onChange={(e) => {
                                const val = Math.max(
                                  1,
                                  Number(e.target.value) || 1
                                );
                                const nextMappings =
                                  activeUploaded.tableMappings.map((m, mIdx) =>
                                    mIdx === idx
                                      ? { ...m, dataStartRow: val }
                                      : m
                                  );
                                updateSlotTemplate(activeSlot, {
                                  ...activeUploaded,
                                  tableMappings: nextMappings,
                                });
                              }}
                              className="w-16 px-2 py-1 rounded-md text-xs font-mono-tabular bg-white/85 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mini Sheet Grid Preview */}
                {activeUploaded.previewRows.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-900/10 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                        Pratinjau Sheet Tersalin ({activeUploaded.targetSheetName})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowSheetPreview((prev) => !prev)}
                        className="text-[11px] font-semibold text-[var(--spil-accent-text)] hover:underline cursor-pointer"
                      >
                        {showSheetPreview ? 'Sembunyikan' : 'Tampilkan'}
                      </button>
                    </div>
                    {showSheetPreview && (
                      <div className="overflow-x-auto rounded-lg border border-slate-900/12 dark:border-white/12 bg-white/75 dark:bg-slate-950/60">
                        <table className="w-full border-collapse text-[10px] font-mono-tabular">
                          <tbody>
                            {activeUploaded.previewRows
                              .slice(0, 8)
                              .map((row, rIdx) => (
                                <tr
                                  key={rIdx}
                                  className="border-b last:border-b-0 border-slate-900/8 dark:border-white/8"
                                >
                                  <td className="px-1.5 py-1 bg-white/70 dark:bg-white/[0.05] text-slate-500 w-7 text-center border-r border-slate-900/8 dark:border-white/8">
                                    {row[0]?.row ?? rIdx + 1}
                                  </td>
                                  {row.slice(0, 7).map((cell) => (
                                    <td
                                      key={cell.ref}
                                      title={
                                        cell.formula
                                          ? `${cell.ref}: ${cell.formula}`
                                          : cell.text
                                      }
                                      className={`px-2 py-1 border-r last:border-r-0 border-slate-900/8 dark:border-white/8 max-w-[120px] truncate ${
                                        cell.formula
                                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold'
                                          : 'text-slate-800 dark:text-slate-200'
                                      }`}
                                    >
                                      {cell.formula
                                        ? `fx ${cell.formula}`
                                        : cell.text || '—'}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-900/15 dark:border-white/15 px-3.5 py-3 text-[11px] text-slate-600 dark:text-slate-400">
                Bagian{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {activeSlot === 'weekly'
                    ? 'Template Mingguan'
                    : 'Template Bulanan'}
                </span>{' '}
                belum memiliki file. Klik tombol{' '}
                <span className="font-semibold">Upload</span> pada kartu di atas atau tetap gunakan tata letak standar SPIL di bawah.
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Judul Utama Laporan
                </label>
                <input
                  type="text"
                  value={template.headerTitle}
                  onChange={(e) =>
                    onChange({ ...template, headerTitle: e.target.value })
                  }
                  placeholder="SPIL — Laporan Keuangan & Jadwal"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Subjudul Laporan
                </label>
                <input
                  type="text"
                  value={template.subHeaderText}
                  onChange={(e) =>
                    onChange({ ...template, subHeaderText: e.target.value })
                  }
                  placeholder="Rekap Operasional & Pendapatan Lapangan"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Alamat / Kontak Kop Venue
              </label>
              <input
                type="text"
                value={template.venueAddress}
                onChange={(e) =>
                  onChange({ ...template, venueAddress: e.target.value })
                }
                placeholder="Jl. Gelora Olahraga No. 12"
                className={inputClass}
              />
            </div>

            {/* Isi & Bagian Laporan */}
            <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-2.5">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Bagian yang Ditampilkan
              </div>
              <div className="divide-y divide-slate-900/8 dark:divide-white/8">
                {toggleItems.map((item) => {
                  const checked = template[item.key];
                  return (
                    <div
                      key={item.key}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                          {item.label}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        onClick={() =>
                          onChange({ ...template, [item.key]: !checked })
                        }
                        className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          checked
                            ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)]'
                            : 'bg-white/85 dark:bg-slate-950/60 border-slate-900/12 dark:border-white/14 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`w-6 h-3.5 rounded-full p-0.5 flex items-center transition-colors ${
                            checked
                              ? 'bg-[var(--spil-accent)] justify-end'
                              : 'bg-slate-400/50 dark:bg-slate-600 justify-start'
                          }`}
                        >
                          <span className="w-2.5 h-2.5 rounded-full bg-white shadow-sm" />
                        </span>
                        <span>{checked ? 'Aktif' : 'Nonaktif'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {template.showSignatures && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Label Tanda Tangan Kiri
                  </label>
                  <input
                    type="text"
                    value={template.signatureLeftLabel}
                    onChange={(e) =>
                      onChange({
                        ...template,
                        signatureLeftLabel: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Label Tanda Tangan Kanan
                  </label>
                  <input
                    type="text"
                    value={template.signatureRightLabel}
                    onChange={(e) =>
                      onChange({
                        ...template,
                        signatureRightLabel: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Catatan Kaki (Footer Laporan)
              </label>
              <input
                type="text"
                value={template.footerNote}
                onChange={(e) =>
                  onChange({ ...template, footerNote: e.target.value })
                }
                placeholder="Dokumen dicetak resmi melalui sistem SPIL."
                className={inputClass}
              />
            </div>

            {/* Pengaturan Default Export */}
            <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-3">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Pengaturan Bawaan Dialog Export
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Format Utama
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['pdf', 'excel', 'csv', 'png'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() =>
                          onChange({ ...template, defaultFormat: fmt })
                        }
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold uppercase border transition-colors cursor-pointer whitespace-nowrap ${
                          template.defaultFormat === fmt
                            ? 'bg-[var(--spil-accent)] border-[var(--spil-accent)] text-[var(--spil-accent-fg)]'
                            : 'bg-white/80 dark:bg-slate-950/50 border-slate-900/10 dark:border-white/10 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Ukuran Kertas
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['a4', 'a5', 'letter', 'f4'] as const).map((paper) => (
                      <button
                        key={paper}
                        type="button"
                        onClick={() =>
                          onChange({ ...template, defaultPaperSize: paper })
                        }
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold uppercase border transition-colors cursor-pointer whitespace-nowrap ${
                          template.defaultPaperSize === paper
                            ? 'bg-[var(--spil-accent)] border-[var(--spil-accent)] text-[var(--spil-accent-fg)]'
                            : 'bg-white/80 dark:bg-slate-950/50 border-slate-900/10 dark:border-white/10 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {PAPER_DIMENSIONS_MM[paper].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Orientasi Kertas
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {(
                      [
                        { id: 'portrait', label: 'Portrait' },
                        { id: 'landscape', label: 'Landscape' },
                      ] as const
                    ).map((ori) => (
                      <button
                        key={ori.id}
                        type="button"
                        onClick={() =>
                          onChange({ ...template, defaultOrientation: ori.id })
                        }
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                          template.defaultOrientation === ori.id
                            ? 'bg-[var(--spil-accent)] border-[var(--spil-accent)] text-[var(--spil-accent-fg)]'
                            : 'bg-white/80 dark:bg-slate-950/50 border-slate-900/10 dark:border-white/10 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {ori.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                setUploadError(null);
                onChange(DEFAULT_REPORT_TEMPLATE);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <IoRefreshOutline className="w-4 h-4" />
              Reset Default
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onOpenExport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <IoDownloadOutline className="w-4 h-4" />
              Uji &amp; Export Laporan
            </motion.button>
          </div>
        </section>

        {/* Live Paper Preview */}
        <section className="glass-surface rounded-2xl p-6 space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Pratinjau Tata Letak Laporan
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {PAPER_DIMENSIONS_MM[template.defaultPaperSize].label} ·{' '}
                {template.defaultOrientation === 'landscape'
                  ? 'Landscape'
                  : 'Portrait'}{' '}
                · Format {template.defaultFormat.toUpperCase()}
              </p>
            </div>
          </div>

          {(weeklyUploaded?.enabled || monthlyUploaded?.enabled) && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-[11px] text-emerald-800 dark:text-emerald-200 space-y-1">
              {weeklyUploaded?.enabled && (
                <div className="font-semibold flex items-center gap-1.5">
                  <IoLockClosedOutline className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Mingguan: {weeklyUploaded.fileName}
                  </span>
                </div>
              )}
              {monthlyUploaded?.enabled && (
                <div className="font-semibold flex items-center gap-1.5">
                  <IoLockClosedOutline className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Bulanan: {monthlyUploaded.fileName}
                  </span>
                </div>
              )}
              {activeUploaded?.enabled && (
                <div className="font-mono-tabular text-[10px] opacity-90 pt-0.5">
                  Margin {activeSlot === 'weekly' ? 'Mingguan' : 'Bulanan'}: A{' '}
                  {inchesToMmText(activeUploaded.margins.top)} · B{' '}
                  {inchesToMmText(activeUploaded.margins.bottom)} · Ki{' '}
                  {inchesToMmText(activeUploaded.margins.left)} · Ka{' '}
                  {inchesToMmText(activeUploaded.margins.right)}
                </div>
              )}
            </div>
          )}

          <div className="rounded-xl bg-white text-slate-900 p-4 shadow-md border border-slate-200 space-y-3 text-[11px]">
            {/* Banner Preview */}
            <div className="rounded-lg bg-slate-900 text-white p-3 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-xs truncate">
                  {template.headerTitle || 'SPIL — Laporan Keuangan & Jadwal'}
                </div>
                <span className="text-[9px] text-slate-300 font-mono-tabular shrink-0">
                  {PAPER_DIMENSIONS_MM[template.defaultPaperSize].label}
                </span>
              </div>
              <div className="text-[10px] text-slate-300 truncate">
                {venueSettings.venueName}
                {template.subHeaderText ? ` · ${template.subHeaderText}` : ''}
              </div>
              {template.venueAddress && (
                <div className="text-[9px] text-slate-400 truncate">
                  {template.venueAddress}
                </div>
              )}
            </div>

            {/* KPI Cards Preview */}
            {template.includeSummaryCards && (
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg bg-slate-100 p-2">
                  <div className="text-[9px] text-slate-500">Pemasukan</div>
                  <div className="font-mono-tabular font-bold text-emerald-700 mt-0.5">
                    Rp 12.4jt
                  </div>
                </div>
                <div className="rounded-lg bg-slate-100 p-2">
                  <div className="text-[9px] text-slate-500">Pengeluaran</div>
                  <div className="font-mono-tabular font-bold text-rose-600 mt-0.5">
                    Rp 1.8jt
                  </div>
                </div>
                <div className="rounded-lg bg-slate-100 p-2">
                  <div className="text-[9px] text-slate-500">Saldo Bersih</div>
                  <div className="font-mono-tabular font-bold text-sky-700 mt-0.5">
                    Rp 10.6jt
                  </div>
                </div>
              </div>
            )}

            {/* Transactions Preview */}
            {template.includeTransactions && (
              <div className="space-y-1">
                <div className="font-semibold text-[10px] text-slate-800">
                  Transaksi Keuangan
                </div>
                <div className="rounded border border-slate-200 overflow-hidden text-[9.5px]">
                  <div className="bg-slate-800 text-white px-2 py-1 flex justify-between">
                    <span>Keterangan</span>
                    <span>Nominal</span>
                  </div>
                  <div className="px-2 py-1.5 flex justify-between border-b border-slate-100">
                    <span>Sewa Lapangan Reguler</span>
                    <span className="font-mono-tabular">Rp 150.000</span>
                  </div>
                  <div className="px-2 py-1.5 flex justify-between bg-slate-50">
                    <span>Perlengkapan Arena</span>
                    <span className="font-mono-tabular">Rp 240.000</span>
                  </div>
                </div>
              </div>
            )}

            {/* Schedules Preview */}
            {template.includeSchedules && (
              <div className="space-y-1">
                <div className="font-semibold text-[10px] text-slate-800">
                  Jadwal &amp; Reservasi
                </div>
                <div className="rounded border border-slate-200 overflow-hidden text-[9.5px]">
                  <div className="bg-slate-800 text-white px-2 py-1 flex justify-between">
                    <span>Pemesan · Lapangan</span>
                    <span>
                      {template.includeDiscountDetails
                        ? 'Bayar / Diskon'
                        : 'Bayar'}
                    </span>
                  </div>
                  <div className="px-2 py-1.5 flex justify-between">
                    <span>PB Garuda · Lap 01</span>
                    <span className="text-slate-600">
                      QRIS
                      {template.includeDiscountDetails
                        ? ' · Diskon Rp 10.000/jam'
                        : ''}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Signatures Preview */}
            {template.showSignatures && (
              <div className="pt-3 grid grid-cols-2 gap-6 text-center text-[9.5px] text-slate-600">
                <div>
                  <div>{template.signatureLeftLabel || 'Dibuat Oleh'}</div>
                  <div className="mt-7 border-b border-slate-400 mx-4" />
                </div>
                <div>
                  <div>{template.signatureRightLabel || 'Disetujui Oleh'}</div>
                  <div className="mt-7 border-b border-slate-400 mx-4" />
                </div>
              </div>
            )}

            {/* Footer Note Preview */}
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[9px] text-slate-400">
              <span className="truncate">
                {template.footerNote || 'Dicetak via SPIL'}
              </span>
              <span className="shrink-0">Hal 1 / 1</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
