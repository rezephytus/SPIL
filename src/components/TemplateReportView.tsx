import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  IoAddOutline,
  IoCalendarOutline,
  IoCheckmarkCircleOutline,
  IoCloudUploadOutline,
  IoCopyOutline,
  IoDocumentTextOutline,
  IoDownloadOutline,
  IoImageOutline,
  IoLockClosedOutline,
  IoReceiptOutline,
  IoRefreshOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import {
  DEFAULT_REPORT_TEMPLATE,
  InvoiceExtraItem,
  ReportTemplateSettings,
  ScheduleBooking,
  UploadedFormulaRole,
  UploadedReportTemplate,
  VenueSettings,
} from '../types/spil';
import {
  buildInvoiceFromBooking,
  resizeLogoImageToDataUrl,
  resolveInvoiceHallName,
} from '../utils/invoicePdf';
import { PAPER_DIMENSIONS_MM } from '../utils/reportExport';
import { saveReportTemplate } from '../utils/storage';
import {
  addTemplateToLibrary,
  analyzeUploadedReportTemplate,
  getSelectedTemplateIdForSlot,
  getTemplateLibraryForSlot,
  refreshTemplateSheetSelection,
  removeTemplateFromLibrary,
  selectTemplateInLibrary,
  updateTemplateInLibrary,
} from '../utils/templateAnalyzer';
import { InvoiceSheetPreview } from './InvoiceSheetPreview';

interface TemplateReportViewProps {
  template: ReportTemplateSettings;
  venueSettings: VenueSettings;
  onChange: (next: ReportTemplateSettings) => void;
  onOpenExport: () => void;
}

type TemplateSectionMode = 'report' | 'invoice';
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

const DEFAULT_SAMPLE_INVOICE_EXTRAS: InvoiceExtraItem[] = [
  { id: 'prev-m1', category: 'Minuman', name: 'Teh Pucuk 350ml 1', amount: 8000 },
  { id: 'prev-m2', category: 'Minuman', name: "Ye'os Leci 1", amount: 13000 },
  { id: 'prev-m3', category: 'Minuman', name: 'Hydrococo 500ml 2', amount: 36000 },
  { id: 'prev-s1', category: 'Shuttlecock', name: 'SG Gold @1 Slop', amount: 150000 },
];

export const TemplateReportView: React.FC<TemplateReportViewProps> = ({
  template,
  venueSettings,
  onChange,
  onOpenExport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetSlotRef = useRef<UploadPeriodSlot>('weekly');

  const [sectionMode, setSectionMode] = useState<TemplateSectionMode>('report');
  const [activeSlot, setActiveSlot] = useState<UploadPeriodSlot>(() =>
    template.defaultRangeMode === 'weekly' ? 'weekly' : 'monthly'
  );
  const [parsingSlot, setParsingSlot] = useState<UploadPeriodSlot | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [showSheetPreview, setShowSheetPreview] = useState(true);

  // Interactive sample state for Template Invoice Default Preview
  const [sampleExtras, setSampleExtras] = useState<InvoiceExtraItem[]>(
    DEFAULT_SAMPLE_INVOICE_EXTRAS
  );
  const [sampleCourtAmount, setSampleCourtAmount] = useState<number>(150000);
  const [samplePhone, setSamplePhone] = useState<string>('+62 821-2585-0120');
  const [sampleExtraNote, setSampleExtraNote] = useState<string>(
    'Pembelian Minuman dan Shuttlecock Lunas pada Jumat, 13 November 2026'
  );
  const [newSampleCat, setNewSampleCat] = useState('Minuman');
  const [newSampleName, setNewSampleName] = useState('');
  const [newSampleAmount, setNewSampleAmount] = useState('');

  const slotLibrary = getTemplateLibraryForSlot(template, activeSlot);
  const selectedTemplateId = getSelectedTemplateIdForSlot(template, activeSlot);
  const activeUploaded: UploadedReportTemplate | null =
    selectedTemplateId
      ? slotLibrary.find((t) => t.id === selectedTemplateId) ?? null
      : null;

  const resolvedHallName = resolveInvoiceHallName(venueSettings, template);

  const sampleComputedInvoice = useMemo(() => {
    const sampleBooking: ScheduleBooking = {
      id: 'sample-invoice-preview',
      scheduleType: 'regular',
      playDate: '2026-11-13',
      bookerName: 'Annisa',
      clubName: '',
      customerPhone: samplePhone,
      courts: ['Lapangan 01'],
      timeSlots: ['17:00 - 18:00', '18:00 - 19:00'],
      paymentMethod: 'Via AYO Indonesia',
      paymentDate: '2026-11-12',
      amount: sampleCourtAmount,
      notes: '',
      invoiceItems: sampleExtras,
      invoiceExtraNote: sampleExtraNote,
      createdAt: new Date(2026, 10, 12, 10, 0).getTime(),
    };
    return buildInvoiceFromBooking(
      sampleBooking,
      venueSettings,
      0,
      resolvedHallName
    );
  }, [
    resolvedHallName,
    sampleCourtAmount,
    sampleExtraNote,
    sampleExtras,
    samplePhone,
    venueSettings,
  ]);

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl text-sm bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors';

  const compactInputClass =
    'w-full px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular bg-white/85 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors';

  const updateSelectedUploaded = (nextUploaded: UploadedReportTemplate) => {
    const nextSettings = updateTemplateInLibrary(
      template,
      activeSlot,
      nextUploaded
    );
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
      const parsed = await analyzeUploadedReportTemplate(file, {
        source: 'template_upload',
      });
      const baseSettings: ReportTemplateSettings = {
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
            : parsed.fileExt === 'pdf'
              ? 'pdf'
              : parsed.fileExt === 'xlsx' ||
                  parsed.fileExt === 'xlsm' ||
                  parsed.fileExt === 'xls' ||
                  parsed.fileExt === 'ods'
                ? 'excel'
                : template.defaultFormat,
      };
      const nextSettings = addTemplateToLibrary(
        baseSettings,
        targetSlot,
        parsed,
        true
      );
      if (!saveReportTemplate(nextSettings)) {
        setUploadError(
          'Penyimpanan browser penuh untuk menambahkan template lagi. Hapus template lama di daftar terlebih dahulu.'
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
          : 'Gagal membaca file template. Pastikan file Excel/CSV/PDF valid.'
      );
    } finally {
      setParsingSlot(null);
    }
  };

  const handleDuplicateToOtherSlot = (item: UploadedReportTemplate) => {
    const toSlot: UploadPeriodSlot =
      activeSlot === 'weekly' ? 'monthly' : 'weekly';
    const cloned: UploadedReportTemplate = {
      ...item,
      id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      uploadedAt: Date.now(),
    };
    const nextSettings = addTemplateToLibrary(template, toSlot, cloned, true);
    if (!saveReportTemplate(nextSettings)) {
      setUploadError(
        'Penyimpanan browser tidak cukup untuk menyalin template ke tab lainnya.'
      );
      return;
    }
    setUploadError(null);
    onChange(nextSettings);
    setActiveSlot(toSlot);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);
    try {
      const dataUrl = await resizeLogoImageToDataUrl(file);
      onChange({ ...template, invoiceLogoDataUrl: dataUrl });
    } catch (err) {
      setLogoError(
        err instanceof Error ? err.message : 'Gagal membaca file gambar logo.'
      );
    }
  };

  const handleAddSampleExtra = (e: React.FormEvent) => {
    e.preventDefault();
    const cat = newSampleCat.trim() || 'Minuman';
    const name = newSampleName.trim();
    const amt = Math.max(
      0,
      Math.round(Number(newSampleAmount.replace(/[^\d]/g, '')) || 0)
    );
    if (!name) return;
    setSampleExtras((prev) => [
      ...prev,
      {
        id: `prev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        category: cat,
        name,
        amount: amt,
      },
    ]);
    setNewSampleName('');
    setNewSampleAmount('');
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
      label: 'Ringkasan Reservasi & Pendapatan',
      desc: 'Tampilkan blok 1. Jumlah Reservasi & 2. Total Pendapatan',
    },
    {
      key: 'includeSchedules',
      label: 'Tabel Pemakaian & Pendapatan Lapangan',
      desc: 'Sertakan tabel lengkap 14 kolom per hari & subtotal mingguan/bulanan',
    },
    {
      key: 'includeTransactions',
      label: 'Tabel Transaksi Keuangan Tambahan (Excel)',
      desc: 'Sertakan sheet transaksi kas/pemasukan-pengeluaran pada file Excel',
    },
    {
      key: 'includeDiscountDetails',
      label: 'Tandai Baris Membership (Sorot Kuning)',
      desc: 'Tampilkan status Membership dan detail keterangan baris',
    },
    {
      key: 'showSignatures',
      label: 'Kolom Pengesahan & Dibuat Oleh',
      desc: 'Tambahkan kota, tanggal, dan nama penandatangan di kanan bawah',
    },
  ];

  const weeklyCount = getTemplateLibraryForSlot(template, 'weekly').length;
  const monthlyCount = getTemplateLibraryForSlot(template, 'monthly').length;

  return (
    <div className="space-y-5">
      {/* Top Level Mode Switcher: Template Laporan vs Template Invoice */}
      <div className="glass-surface rounded-2xl p-1.5 inline-flex w-full sm:w-auto gap-1">
        {(
          [
            {
              id: 'report' as const,
              label: 'Template Laporan (Mingguan & Bulanan)',
              icon: IoDocumentTextOutline,
            },
            {
              id: 'invoice' as const,
              label: 'Template Invoice Default',
              icon: IoReceiptOutline,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = sectionMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionMode(tab.id)}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {sectionMode === 'report' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Config & Radio List Template */}
          <section className="glass-surface rounded-2xl p-6 space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Template Report
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Pilih template standar Champions atau template hasil upload &amp; scan (.CSV, .Excel, .PDF) untuk laporan Mingguan dan Bulanan
                </p>
              </div>
              <IoDocumentTextOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
            </div>

            {/* Upload & Radio Selection Box with Tab Mingguan & Bulanan */}
            <div className="rounded-xl border border-slate-900/12 dark:border-white/14 bg-white/70 dark:bg-slate-950/40 p-4 space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.xlsm,.ods,.csv,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Tab Mingguan & Bulanan */}
                <div className="inline-flex rounded-xl p-1 bg-white/90 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/12 gap-1">
                  {(
                    [
                      { id: 'weekly' as const, label: 'Mingguan', count: weeklyCount },
                      { id: 'monthly' as const, label: 'Bulanan', count: monthlyCount },
                    ] as const
                  ).map((tab) => {
                    const isActive = activeSlot === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveSlot(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] shadow-sm'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10'
                        }`}
                      >
                        <IoCalendarOutline className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                        <span
                          className={`font-mono-tabular text-[10px] px-1.5 py-0.5 rounded ${
                            isActive
                              ? 'bg-white/20 text-[var(--spil-accent-fg)]'
                              : 'bg-slate-900/8 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {tab.count + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  disabled={parsingSlot !== null}
                  onClick={() => triggerSlotUpload(activeSlot)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <IoCloudUploadOutline className="w-4 h-4" />
                  <span>
                    {parsingSlot === activeSlot
                      ? 'Memindai File...'
                      : `Upload Template ${activeSlot === 'weekly' ? 'Mingguan' : 'Bulanan'}`}
                  </span>
                </motion.button>
              </div>

              {uploadError && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {uploadError}
                </div>
              )}

              {/* List Template di Upload (Radio Button Group) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    List Template {activeSlot === 'weekly' ? 'Mingguan' : 'Bulanan'} (Pilih Salah Satu)
                  </span>
                  <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                    {slotLibrary.length} template diunggah
                  </span>
                </div>

                <div
                  role="radiogroup"
                  aria-label={`Pilihan Template Laporan ${activeSlot === 'weekly' ? 'Mingguan' : 'Bulanan'}`}
                  className="space-y-2"
                >
                  {/* Radio Option 0: Template Default */}
                  <label
                    className={`flex items-start gap-3 rounded-xl border p-3 transition-colors cursor-pointer ${
                      selectedTemplateId === null
                        ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)]'
                        : 'bg-white/60 dark:bg-slate-950/45 border-slate-900/10 dark:border-white/12 hover:border-[var(--spil-accent)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`template-choice-${activeSlot}`}
                      checked={selectedTemplateId === null}
                      onChange={() =>
                        onChange(selectTemplateInLibrary(template, activeSlot, null))
                      }
                      className="mt-1 w-4 h-4 accent-[var(--spil-accent)] shrink-0 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Template Default — Laporan Pemakaian &amp; Pendapatan Lapangan
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300">
                          Bawaan Sistem
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                        Tata letak resmi 14 kolom (Header Biru, Subtotal Harian &amp;{' '}
                        {activeSlot === 'weekly' ? 'Mingguan' : 'Bulanan'}, Sorotan Membership, Ringkasan Reservasi &amp; Pendapatan).
                      </p>
                    </div>
                  </label>

                  {/* Radio Options 1..N: Uploaded / Scanned Templates */}
                  {slotLibrary.map((item) => {
                    const isChecked = selectedTemplateId === item.id;
                    const isFromBookingScan = item.source === 'booking_upload';
                    return (
                      <div
                        key={item.id}
                        className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${
                          isChecked
                            ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)]'
                            : 'bg-white/60 dark:bg-slate-950/45 border-slate-900/10 dark:border-white/12 hover:border-[var(--spil-accent)]'
                        }`}
                      >
                        <input
                          type="radio"
                          id={`radio-tpl-${activeSlot}-${item.id}`}
                          name={`template-choice-${activeSlot}`}
                          checked={isChecked}
                          onChange={() =>
                            onChange(
                              selectTemplateInLibrary(template, activeSlot, item.id)
                            )
                          }
                          className="mt-1 w-4 h-4 accent-[var(--spil-accent)] shrink-0 cursor-pointer"
                        />
                        <label
                          htmlFor={`radio-tpl-${activeSlot}-${item.id}`}
                          className="min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[260px]">
                              {item.fileName}
                            </span>
                            <span className="text-[10px] font-mono-tabular font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/10 text-slate-700 dark:text-slate-300">
                              {item.fileExt}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                isFromBookingScan
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                              }`}
                            >
                              {isFromBookingScan
                                ? `Scan Data (${item.importedRecordCount ?? 0} baris)`
                                : 'Upload Template'}
                            </span>
                          </div>
                          <div className="font-mono-tabular text-[10.5px] text-slate-600 dark:text-slate-400 mt-1">
                            {formatFileSize(item.fileSize)} · {item.rowCount}×{item.colCount} ·{' '}
                            {item.formulas.length} rumus · Margin A{' '}
                            {inchesToMmText(item.margins.top)} / Ki{' '}
                            {inchesToMmText(item.margins.left)}
                          </div>
                        </label>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDuplicateToOtherSlot(item)}
                            title={
                              activeSlot === 'weekly'
                                ? 'Salin ke Tab Bulanan'
                                : 'Salin ke Tab Mingguan'
                            }
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 hover:text-[var(--spil-accent-text)] transition-colors cursor-pointer"
                          >
                            <IoCopyOutline className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUploadError(null);
                              onChange(
                                removeTemplateFromLibrary(
                                  template,
                                  activeSlot,
                                  item.id
                                )
                              );
                            }}
                            title="Hapus template ini"
                            className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          >
                            <IoTrashOutline className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Inspector for Selected Uploaded Template */}
              {activeUploaded && (
                <div className="space-y-4 pt-3 border-t border-slate-900/10 dark:border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--spil-accent-text)]">
                        Detail Format Terscan ({activeUploaded.fileName})
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                        {activeUploaded.sheetNames.length} sheet ·{' '}
                        {activeUploaded.formulas.length} rumus terdeteksi
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={activeUploaded.lockOriginalLayout}
                      onClick={() =>
                        updateSelectedUploaded({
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

                  {activeUploaded.sheetNames.length > 1 && (
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Sheet Utama yang Dipakai
                      </label>
                      <select
                        value={activeUploaded.targetSheetName}
                        onChange={(e) =>
                          updateSelectedUploaded(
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

                  {/* Formulas */}
                  {activeUploaded.formulas.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                        Perkiraan Rumus Asli ({activeUploaded.formulas.length})
                      </span>
                      <div className="max-h-36 overflow-y-auto divide-y divide-slate-900/8 dark:divide-white/8 rounded-lg border border-slate-900/10 dark:border-white/10 bg-white/40 dark:bg-slate-950/40">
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
                            <code className="font-mono-tabular text-[10px] text-slate-700 dark:text-slate-300 bg-white/75 dark:bg-white/10 px-1.5 py-0.5 rounded shrink-0 max-w-[160px] truncate">
                              {f.formula}
                            </code>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Cell Bindings */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                        Sel Venue
                      </label>
                      <input
                        type="text"
                        value={activeUploaded.summaryBindings.venueNameCell}
                        onChange={(e) =>
                          updateSelectedUploaded({
                            ...activeUploaded,
                            summaryBindings: {
                              ...activeUploaded.summaryBindings,
                              venueNameCell: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        placeholder="B2"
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
                          updateSelectedUploaded({
                            ...activeUploaded,
                            summaryBindings: {
                              ...activeUploaded.summaryBindings,
                              periodRangeCell: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        placeholder="B3"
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
                          updateSelectedUploaded({
                            ...activeUploaded,
                            summaryBindings: {
                              ...activeUploaded.summaryBindings,
                              totalIncomeCell: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        placeholder="D5"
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
                          updateSelectedUploaded({
                            ...activeUploaded,
                            summaryBindings: {
                              ...activeUploaded.summaryBindings,
                              totalExpenseCell: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        placeholder="D6"
                        className={compactInputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                        Sel Saldo
                      </label>
                      <input
                        type="text"
                        value={activeUploaded.summaryBindings.netBalanceCell}
                        onChange={(e) =>
                          updateSelectedUploaded({
                            ...activeUploaded,
                            summaryBindings: {
                              ...activeUploaded.summaryBindings,
                              netBalanceCell: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        placeholder="D7"
                        className={compactInputClass}
                      />
                    </div>
                  </div>

                  {/* Mini Sheet Grid Preview */}
                  {activeUploaded.previewRows.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-900/10 dark:border-white/10">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                          Pratinjau Struktur Terpindai ({activeUploaded.targetSheetName})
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
              )}
            </div>

            {/* Header & Content Fields */}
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
                    placeholder="LAPORAN PEMAKAIAN DAN PENDAPATAN LAPANGAN"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Kota / Alamat Pengesahan
                  </label>
                  <input
                    type="text"
                    value={template.venueAddress}
                    onChange={(e) =>
                      onChange({ ...template, venueAddress: e.target.value })
                    }
                    placeholder="Tangerang, Indonesia"
                    className={inputClass}
                  />
                </div>
              </div>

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
                      Label Pengesahan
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
                      placeholder="Dibuat Oleh,"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Catatan Kaki Tambahan
                    </label>
                    <input
                      type="text"
                      value={template.footerNote}
                      onChange={(e) =>
                        onChange({ ...template, footerNote: e.target.value })
                      }
                      placeholder="Dokumen dicetak resmi melalui sistem pencatatan SPIL."
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {/* Warna Penanda Baris Free Book */}
              <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Warna Penanda Baris Free Book di Report
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Baris Free Book tampil tanpa nominal &amp; durasi serta ditandai warna ini pada laporan PDF/PNG.
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Pilih warna penanda Free Book"
                      value={template.freeBookHighlightColor || '#FEE2E2'}
                      onChange={(e) =>
                        onChange({
                          ...template,
                          freeBookHighlightColor: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-8 h-7 rounded-lg border border-slate-900/15 dark:border-white/20 bg-transparent cursor-pointer"
                    />
                    <span className="font-mono-tabular text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      {(template.freeBookHighlightColor || '#FEE2E2').toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { hex: '#FEE2E2', label: 'Merah Muda Semi Putih' },
                    { hex: '#FFE4E6', label: 'Rose Muda' },
                    { hex: '#FCE7F3', label: 'Pink Lembut' },
                    { hex: '#FFEDD5', label: 'Peach Lembut' },
                    { hex: '#E0E7FF', label: 'Indigo Pucat' },
                  ].map((preset) => {
                    const active =
                      (
                        template.freeBookHighlightColor || '#FEE2E2'
                      ).toUpperCase() === preset.hex;
                    return (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...template,
                            freeBookHighlightColor: preset.hex,
                          })
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--spil-accent)] bg-[var(--spil-accent-soft)] text-[var(--spil-accent-text)] font-semibold'
                            : 'border-slate-900/10 dark:border-white/12 bg-white/80 dark:bg-slate-950/50 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-3 h-3 rounded-sm border border-slate-900/25 shrink-0"
                          style={{ backgroundColor: preset.hex }}
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Export Defaults */}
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
                          { id: 'landscape', label: 'Landscape (Rekomendasi)' },
                          { id: 'portrait', label: 'Portrait' },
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

          {/* Right Column: Live Paper Preview */}
          <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Pratinjau Laporan {activeSlot === 'weekly' ? 'Mingguan' : 'Bulanan'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeUploaded
                    ? `Menggunakan template upload: ${activeUploaded.fileName}`
                    : `Template Default · ${PAPER_DIMENSIONS_MM[template.defaultPaperSize].label} ${template.defaultOrientation}`}
                </p>
              </div>
              <span className="text-[10.5px] font-semibold px-2 py-1 rounded-lg bg-[var(--spil-accent-soft)] text-[var(--spil-accent-text)] shrink-0">
                {activeUploaded ? 'Uploaded' : 'Default'}
              </span>
            </div>

            {activeUploaded ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-[11px] text-emerald-800 dark:text-emerald-200 space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <IoCheckmarkCircleOutline className="w-4 h-4 shrink-0" />
                    <span className="truncate">{activeUploaded.fileName}</span>
                  </div>
                  <div className="font-mono-tabular text-[10px]">
                    Margin: A {inchesToMmText(activeUploaded.margins.top)} · B{' '}
                    {inchesToMmText(activeUploaded.margins.bottom)} · Ki{' '}
                    {inchesToMmText(activeUploaded.margins.left)} · Ka{' '}
                    {inchesToMmText(activeUploaded.margins.right)}
                  </div>
                </div>

                <div className="rounded-xl bg-white text-slate-900 p-3 shadow-md border border-slate-200 overflow-x-auto">
                  <table className="w-full border-collapse text-[9px] font-mono-tabular">
                    <tbody>
                      {activeUploaded.previewRows.slice(0, 12).map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="border-b last:border-b-0 border-slate-200"
                        >
                          {row.slice(0, 7).map((cell) => (
                            <td
                              key={cell.ref}
                              className={`px-1.5 py-1 border-r last:border-r-0 border-slate-200 truncate max-w-[95px] ${
                                rIdx === 0
                                  ? 'font-bold bg-sky-100 text-slate-900'
                                  : cell.formula
                                    ? 'bg-emerald-50 text-emerald-800 font-semibold'
                                    : ''
                              }`}
                            >
                              {cell.formula ? `=${cell.formula}` : cell.text || ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* Authentic Champions Default Weekly/Monthly Report Preview */
              <div className="rounded-xl bg-white text-slate-900 p-3.5 shadow-md border border-slate-200 space-y-2.5 text-[9px]">
                {/* Centered 3-Line Official Header */}
                <div className="text-center space-y-0.5 pt-0.5">
                  <div className="text-[8.5px] font-semibold uppercase tracking-wide text-slate-700">
                    {template.headerTitle ||
                      'LAPORAN PEMAKAIAN DAN PENDAPATAN LAPANGAN'}
                  </div>
                  <div className="text-xs font-extrabold uppercase tracking-tight text-slate-950">
                    {resolvedHallName}
                  </div>
                  <div className="text-[8.5px] font-semibold uppercase text-slate-700">
                    {activeSlot === 'weekly'
                      ? 'PERIODE DESEMBER 2026 (07 - 13 DESEMBER)'
                      : 'PERIODE NOVEMBER 2026'}
                  </div>
                </div>

                {/* 14-Column Blue Champions Header Table */}
                <div className="overflow-x-auto border border-slate-900">
                  <table className="w-full border-collapse text-[7.5px] leading-tight min-w-[440px]">
                    <thead>
                      <tr className="bg-[#0099db] text-slate-950 font-bold text-center">
                        <th rowSpan={2} className="border border-slate-900 px-1 py-1">
                          NO
                        </th>
                        <th rowSpan={2} className="border border-slate-900 px-1 py-1">
                          HARI
                        </th>
                        <th rowSpan={2} className="border border-slate-900 px-1 py-1">
                          TANGGAL
                        </th>
                        <th rowSpan={2} className="border border-slate-900 px-1 py-1">
                          LAPANGAN
                        </th>
                        <th colSpan={2} className="border border-slate-900 px-1 py-0.5">
                          DATA PEMESANAN
                        </th>
                        <th rowSpan={2} className="border border-slate-900 px-1 py-1">
                          JAM PEMAKAIAN
                        </th>
                        <th rowSpan={2} className="border border-slate-900 px-1 py-1">
                          DURASI
                        </th>
                        <th rowSpan={2} className="border border-slate-900 px-1 py-1">
                          TOTAL BAYAR
                        </th>
                        <th rowSpan={2} className="border border-slate-900 px-1 py-1">
                          INCOME
                        </th>
                        <th colSpan={3} className="border border-slate-900 px-1 py-0.5">
                          DETAIL PEMBAYARAN
                        </th>
                        <th rowSpan={2} className="border border-slate-900 px-1 py-1">
                          KET.
                        </th>
                      </tr>
                      <tr className="bg-[#0099db] text-slate-950 font-bold text-center">
                        <th className="border border-slate-900 px-1 py-0.5">
                          KLUB
                        </th>
                        <th className="border border-slate-900 px-1 py-0.5">
                          PEMESAN
                        </th>
                        <th className="border border-slate-900 px-1 py-0.5">
                          TGL BAYAR
                        </th>
                        <th className="border border-slate-900 px-1 py-0.5">
                          METODE
                        </th>
                        <th className="border border-slate-900 px-1 py-0.5">
                          STATUS
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        className={
                          template.includeDiscountDetails
                            ? 'bg-yellow-300 font-medium'
                            : ''
                        }
                      >
                        <td className="border border-slate-900 px-1 py-0.5 text-center">
                          01.
                        </td>
                        <td
                          rowSpan={3}
                          className="border border-slate-900 px-1 py-0.5 text-center align-middle bg-white"
                        >
                          Senin
                        </td>
                        <td
                          rowSpan={3}
                          className="border border-slate-900 px-1 py-0.5 text-center align-middle bg-white font-mono-tabular"
                        >
                          {activeSlot === 'weekly' ? '07/12/2026' : '02/11/2026'}
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          Lapangan 1
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          LG
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          Sargent
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-center font-mono-tabular">
                          18.00 - 20.00
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-center">
                          2 Jam
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-right font-mono-tabular">
                          Rp. 130.000
                        </td>
                        <td
                          rowSpan={3}
                          className="border border-slate-900 px-1 py-0.5 text-right align-middle bg-white font-semibold font-mono-tabular"
                        >
                          Rp. 270.000
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-center font-mono-tabular">
                          30/11/2026
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          Qris
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          Membership
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5" />
                      </tr>
                      <tr>
                        <td className="border border-slate-900 px-1 py-0.5 text-center">
                          02.
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          Lapangan 3
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">-</td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          Stephanie
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-center font-mono-tabular">
                          18.00 - 20.00
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-center">
                          2 Jam
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-right font-mono-tabular">
                          Rp. 140.000
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-center font-mono-tabular">
                          06/12/2026
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          Via AYO Indonesia
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5" />
                        <td className="border border-slate-900 px-1 py-0.5" />
                      </tr>
                      <tr
                        style={{
                          backgroundColor:
                            template.freeBookHighlightColor || '#FEE2E2',
                        }}
                      >
                        <td className="border border-slate-900 px-1 py-0.5 text-center">
                          03.
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          Lapangan 4
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">-</td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          Stephanie Imani
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-center font-mono-tabular">
                          18.00 - 19.00
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-center">
                          -
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-right font-mono-tabular">
                          Rp. -
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5 text-center font-mono-tabular">
                          -
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          -
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          Free Book
                        </td>
                        <td className="border border-slate-900 px-1 py-0.5">
                          Extra 1 jam (Reschedule)
                        </td>
                      </tr>
                      {/* Subtotal Gray Strip */}
                      <tr className="bg-slate-200 font-bold italic text-slate-950">
                        <td
                          colSpan={7}
                          className="border border-slate-900 px-2 py-1 text-center"
                        >
                          {activeSlot === 'weekly'
                            ? 'Total Pemakaian dan Pendapatan Lapangan Periode 07 - 13 Desember 2026'
                            : 'Total Pemakaian dan Pendapatan Lapangan Periode November 2026'}
                        </td>
                        <td className="border border-slate-900 px-1 py-1 text-center not-italic">
                          {activeSlot === 'weekly' ? '110 Jam' : '483 Jam'}
                        </td>
                        <td className="border border-slate-900 px-1 py-1" />
                        <td className="border border-slate-900 px-1 py-1 text-right not-italic font-mono-tabular">
                          {activeSlot === 'weekly'
                            ? 'Rp. 7.945.000'
                            : 'Rp. 34.645.000'}
                        </td>
                        <td
                          colSpan={4}
                          className="border border-slate-900 px-1 py-1"
                        />
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Bottom Recap: 1. Jumlah Reservasi & 2. Total Pendapatan + Signature */}
                <div className="flex items-end justify-between gap-3 pt-1 text-[8px]">
                  {template.includeSummaryCards ? (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-0.5 font-mono-tabular">
                        <div className="font-bold text-slate-950 font-sans">
                          1. Jumlah Reservasi
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>Via AYO Indonesia :</span>
                          <span>{activeSlot === 'weekly' ? '63' : '307'}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>Via Manual Book :</span>
                          <span>{activeSlot === 'weekly' ? '47' : '176'}</span>
                        </div>
                        <div className="flex justify-between gap-2 font-bold border-t border-slate-300 pt-0.5">
                          <span>Total :</span>
                          <span>{activeSlot === 'weekly' ? '110' : '483'}</span>
                        </div>
                        <div className="text-[7px] text-slate-500">
                          {activeSlot === 'weekly'
                            ? '+ 05,45% dari Minggu Lalu'
                            : '- 13,13% dari Bulan Lalu'}
                        </div>
                      </div>

                      <div className="space-y-0.5 font-mono-tabular">
                        <div className="font-bold text-slate-950 font-sans">
                          2. Total Pendapatan
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>Rp.</span>
                          <span>
                            {activeSlot === 'weekly' ? '4.630.000' : '22.215.000'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>Rp.</span>
                          <span>
                            {activeSlot === 'weekly' ? '3.315.000' : '12.430.000'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2 font-bold border-t border-slate-300 pt-0.5">
                          <span>Rp.</span>
                          <span>
                            {activeSlot === 'weekly' ? '7.945.000' : '34.645.000'}
                          </span>
                        </div>
                        <div className="text-[7px] text-slate-500">
                          {activeSlot === 'weekly'
                            ? '+ 06,17% dari Minggu Lalu'
                            : '- 13,45% dari Bulan Lalu'}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div />
                  )}

                  {template.showSignatures && (
                    <div className="text-center shrink-0">
                      <div>
                        {(template.venueAddress || 'Tangerang').split(',')[0].trim()},{' '}
                        {activeSlot === 'weekly'
                          ? '13 Desember 2026'
                          : '30 November 2026'}
                      </div>
                      <div>{template.signatureRightLabel || 'Dibuat Oleh,'}</div>
                      <div className="mt-5 font-semibold text-slate-900">
                        Admin / Owner
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Template Invoice Default Editor + Live Preview */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="glass-surface rounded-2xl p-6 space-y-5 lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Template Invoice Default
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Atur Logo, Nama Hall, Footer, dan uji simulasi item tambahan seperti Minuman atau Shuttlecock sebelum mengunduh PDF di menu Invoice.
                </p>
              </div>
              <IoReceiptOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
            </div>

            <input
              ref={logoFileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
            />

            {/* Logo Uploader */}
            <div className="rounded-xl border border-slate-900/12 dark:border-white/14 bg-white/70 dark:bg-slate-950/40 p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Logo Hall di Pojok Kiri Atas Invoice
              </div>
              <div className="flex items-center gap-3">
                <div className="w-20 h-14 rounded-xl border border-slate-900/12 dark:border-white/14 bg-white flex items-center justify-center overflow-hidden shrink-0">
                  {template.invoiceLogoDataUrl ? (
                    <img
                      src={template.invoiceLogoDataUrl}
                      alt="Logo Invoice"
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <IoImageOutline className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => logoFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
                  >
                    <IoCloudUploadOutline className="w-3.5 h-3.5" />
                    <span>
                      {template.invoiceLogoDataUrl
                        ? 'Ganti Logo'
                        : 'Upload Logo Hall'}
                    </span>
                  </button>
                  {template.invoiceLogoDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...template, invoiceLogoDataUrl: '' })
                      }
                      className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline text-left cursor-pointer"
                    >
                      Hapus Logo
                    </button>
                  )}
                </div>
              </div>
              {logoError && (
                <div className="text-xs text-rose-600 dark:text-rose-400">
                  {logoError}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nama Hall di Invoice
                </label>
                <input
                  type="text"
                  value={template.invoiceHallName ?? ''}
                  onChange={(e) =>
                    onChange({ ...template, invoiceHallName: e.target.value })
                  }
                  placeholder={
                    venueSettings.venueName || 'Champions Badminton Hall'
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Teks Footer Invoice
                </label>
                <input
                  type="text"
                  value={template.invoiceFooterText ?? ''}
                  onChange={(e) =>
                    onChange({
                      ...template,
                      invoiceFooterText: e.target.value,
                    })
                  }
                  placeholder={`Terimakasih sudah memesan dan bermain di ${resolvedHallName}.`}
                  className={inputClass}
                />
              </div>
            </div>

            {/* Sandbox Editor for Preview Items */}
            <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-3">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Simulasi Item &amp; Biaya (Untuk Preview Template)
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10.5px] text-slate-500 dark:text-slate-400 mb-1">
                    No. Telepon Pemesan
                  </label>
                  <input
                    type="text"
                    value={samplePhone}
                    onChange={(e) => setSamplePhone(e.target.value)}
                    className={compactInputClass}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] text-slate-500 dark:text-slate-400 mb-1">
                    Biaya Sewa Lapangan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={sampleCourtAmount}
                    onChange={(e) =>
                      setSampleCourtAmount(
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    className={compactInputClass}
                  />
                </div>
              </div>

              <form
                onSubmit={handleAddSampleExtra}
                className="grid grid-cols-12 gap-1.5"
              >
                <input
                  type="text"
                  value={newSampleCat}
                  onChange={(e) => setNewSampleCat(e.target.value)}
                  placeholder="Kategori"
                  className={`${compactInputClass} col-span-4`}
                />
                <input
                  type="text"
                  value={newSampleName}
                  onChange={(e) => setNewSampleName(e.target.value)}
                  placeholder="Item (mis. Aqua 1)"
                  className={`${compactInputClass} col-span-4 font-sans`}
                />
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={newSampleAmount}
                  onChange={(e) => setNewSampleAmount(e.target.value)}
                  placeholder="Rp"
                  className={`${compactInputClass} col-span-2`}
                />
                <button
                  type="submit"
                  className="col-span-2 inline-flex items-center justify-center rounded-lg bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] cursor-pointer"
                  title="Tambah item simulasi"
                >
                  <IoAddOutline className="w-4 h-4" />
                </button>
              </form>

              <div className="space-y-1 max-h-40 overflow-y-auto">
                {sampleExtras.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/75 dark:bg-slate-950/55 border border-slate-900/10 dark:border-white/10 text-[11px]"
                  >
                    <span className="truncate text-slate-800 dark:text-slate-200">
                      <strong>{it.category}:</strong> {it.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        Rp {it.amount.toLocaleString('id-ID')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSampleExtras((prev) =>
                            prev.filter((x) => x.id !== it.id)
                          )
                        }
                        className="text-rose-600 dark:text-rose-400 hover:opacity-80 cursor-pointer"
                      >
                        <IoTrashOutline className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-[10.5px] text-slate-500 dark:text-slate-400 mb-1">
                  Catatan Pembelian Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={sampleExtraNote}
                  onChange={(e) => setSampleExtraNote(e.target.value)}
                  className={`${compactInputClass} font-sans`}
                />
              </div>
            </div>
          </section>

          <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4 lg:col-span-7">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Pratinjau Template Invoice Default
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tampilan dokumen A4 yang otomatis dipakai saat mengunduh PDF di menu Invoice
              </p>
            </div>

            <InvoiceSheetPreview
              invoice={sampleComputedInvoice}
              hallName={resolvedHallName}
              logoDataUrl={template.invoiceLogoDataUrl}
              venueAddress={template.venueAddress}
              customerPhone={samplePhone}
              footerText={template.invoiceFooterText}
            />
          </section>
        </div>
      )}
    </div>
  );
};
