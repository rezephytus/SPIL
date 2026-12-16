import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  IoAddOutline,
  IoCalendarOutline,
  IoCheckmarkCircleOutline,
  IoCheckmarkDoneOutline,
  IoCloudUploadOutline,
  IoCopyOutline,
  IoCreateOutline,
  IoDownloadOutline,
  IoImageOutline,
  IoOptionsOutline,
  IoReceiptOutline,
  IoSearchOutline,
  IoTimeOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import {
  CustomerContact,
  InvoiceExtraItem,
  ReportTemplateSettings,
  ScheduleBooking,
  UserProfile,
  VenueSettings,
} from '../types/spil';
import {
  formatBulanTahun,
  formatRupiah,
  getLocalIsoDate,
} from '../utils/format';
import {
  buildCustomerKey,
  buildInvoiceFromBooking,
  buildInvoiceSummaryText,
  ComputedInvoice,
  downloadBookingInvoicePdf,
  resizeLogoImageToDataUrl,
  resolveInvoiceHallName,
} from '../utils/invoicePdf';
import { InvoiceSheetPreview } from './InvoiceSheetPreview';

export type InvoiceCategoryTab = 'membership' | 'regular';
type PaymentStatusFilter = 'all' | 'paid' | 'unpaid';

const QUICK_EXTRA_CATEGORIES = [
  'Minuman',
  'Shuttlecock',
  'Perlengkapan',
  'Snack',
] as const;

interface InvoiceViewProps {
  bookings: ScheduleBooking[];
  venueSettings: VenueSettings;
  reportTemplate: ReportTemplateSettings;
  userProfile: UserProfile;
  customerContacts: Record<string, CustomerContact>;
  initialCategoryTab?: InvoiceCategoryTab;
  initialSelectedBookingId?: string | null;
  onChangeReportTemplate: (next: ReportTemplateSettings) => void;
  onUpdateBookingInvoice: (
    bookingId: string,
    updates: Partial<
      Pick<
        ScheduleBooking,
        | 'amount'
        | 'customerPhone'
        | 'invoiceItems'
        | 'invoiceExtraNote'
        | 'paymentDate'
      >
    >
  ) => void;
  onUpdateBookingPaymentDate: (bookingId: string, paymentDate: string) => void;
  onEditBooking: (booking: ScheduleBooking) => void;
}

export const InvoiceView: React.FC<InvoiceViewProps> = ({
  bookings,
  venueSettings,
  reportTemplate,
  userProfile,
  customerContacts,
  initialCategoryTab,
  initialSelectedBookingId,
  onChangeReportTemplate,
  onUpdateBookingInvoice,
  onUpdateBookingPaymentDate,
  onEditBooking,
}) => {
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<InvoiceCategoryTab>(
    initialCategoryTab ?? 'membership'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatusFilter>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedBookingId ?? null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showEditorPanel, setShowEditorPanel] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Add Extra Item form state
  const [newItemCategory, setNewItemCategory] = useState<string>('Minuman');
  const [newItemName, setNewItemName] = useState<string>('');
  const [newItemAmount, setNewItemAmount] = useState<string>('');

  const resolvedHallName = resolveInvoiceHallName(venueSettings, reportTemplate);

  useEffect(() => {
    if (initialCategoryTab) {
      setActiveTab(initialCategoryTab);
    }
  }, [initialCategoryTab]);

  useEffect(() => {
    if (initialSelectedBookingId) {
      setSelectedId(initialSelectedBookingId);
    }
  }, [initialSelectedBookingId]);

  const allInvoices = useMemo(() => {
    const billable = bookings.filter(
      (b) => b.scheduleType !== 'internal' && b.scheduleType !== 'free'
    );
    const membershipSorted = billable
      .filter((b) => b.scheduleType === 'membership')
      .sort((a, b) => {
        const keyA = a.membershipMonth || a.playDate.slice(0, 7);
        const keyB = b.membershipMonth || b.playDate.slice(0, 7);
        return keyB.localeCompare(keyA) || b.createdAt - a.createdAt;
      });
    const regularSorted = billable
      .filter((b) => b.scheduleType === 'regular')
      .sort(
        (a, b) =>
          b.playDate.localeCompare(a.playDate) || b.createdAt - a.createdAt
      );

    return {
      membership: membershipSorted.map((b, idx) =>
        buildInvoiceFromBooking(b, venueSettings, idx, resolvedHallName)
      ),
      regular: regularSorted.map((b, idx) =>
        buildInvoiceFromBooking(b, venueSettings, idx, resolvedHallName)
      ),
    };
  }, [bookings, resolvedHallName, venueSettings]);

  const tabInvoices = allInvoices[activeTab];

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const inv of tabInvoices) {
      const ym =
        inv.category === 'membership'
          ? inv.booking.membershipMonth || inv.booking.playDate.slice(0, 7)
          : inv.booking.playDate.slice(0, 7);
      if (ym) set.add(ym);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [tabInvoices]);

  useEffect(() => {
    if (monthFilter !== 'all' && !availableMonths.includes(monthFilter)) {
      setMonthFilter('all');
    }
  }, [availableMonths, monthFilter]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tabInvoices.filter((inv) => {
      if (statusFilter === 'paid' && !inv.isPaid) return false;
      if (statusFilter === 'unpaid' && inv.isPaid) return false;

      if (monthFilter !== 'all') {
        const ym =
          inv.category === 'membership'
            ? inv.booking.membershipMonth || inv.booking.playDate.slice(0, 7)
            : inv.booking.playDate.slice(0, 7);
        if (ym !== monthFilter) return false;
      }

      if (!q) return true;
      const haystack = [
        inv.invoiceNumber,
        inv.booking.bookerName,
        inv.booking.clubName,
        inv.booking.courts.join(' '),
        inv.booking.paymentMethod,
        inv.periodLabel,
        ...(inv.extraItems.map((it) => `${it.category} ${it.name}`)),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [tabInvoices, statusFilter, monthFilter, searchQuery]);

  const stats = useMemo(() => {
    let totalAmount = 0;
    let paidAmount = 0;
    let paidCount = 0;
    let unpaidAmount = 0;
    let unpaidCount = 0;

    for (const inv of tabInvoices) {
      totalAmount += inv.totalAmount;
      if (inv.isPaid) {
        paidAmount += inv.totalAmount;
        paidCount += 1;
      } else {
        unpaidAmount += inv.totalAmount;
        unpaidCount += 1;
      }
    }

    return {
      totalAmount,
      paidAmount,
      paidCount,
      unpaidAmount,
      unpaidCount,
      totalCount: tabInvoices.length,
    };
  }, [tabInvoices]);

  const selectedInvoice: ComputedInvoice | null = useMemo(() => {
    if (filteredInvoices.length === 0) return null;
    if (selectedId) {
      const match = filteredInvoices.find(
        (inv) => inv.booking.id === selectedId
      );
      if (match) return match;
    }
    return filteredInvoices[0];
  }, [filteredInvoices, selectedId]);

  const resolvedSelectedPhone = useMemo(() => {
    if (!selectedInvoice) return '';
    const key = buildCustomerKey(
      selectedInvoice.booking.bookerName,
      selectedInvoice.booking.clubName
    );
    return (
      selectedInvoice.booking.customerPhone?.trim() ||
      customerContacts[key]?.phone?.trim() ||
      ''
    );
  }, [customerContacts, selectedInvoice]);

  const handleCopySummary = async (invoice: ComputedInvoice) => {
    const key = buildCustomerKey(
      invoice.booking.bookerName,
      invoice.booking.clubName
    );
    const phone =
      invoice.booking.customerPhone?.trim() ||
      customerContacts[key]?.phone?.trim() ||
      '';
    const text = buildInvoiceSummaryText(
      invoice,
      venueSettings,
      reportTemplate,
      phone
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(invoice.booking.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === invoice.booking.id ? null : prev));
      }, 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedId(invoice.booking.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === invoice.booking.id ? null : prev));
      }, 2200);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);
    try {
      const dataUrl = await resizeLogoImageToDataUrl(file);
      onChangeReportTemplate({
        ...reportTemplate,
        invoiceLogoDataUrl: dataUrl,
      });
    } catch (err) {
      setLogoError(
        err instanceof Error ? err.message : 'Gagal memuat file gambar logo.'
      );
    }
  };

  const handleAddExtraItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    const category = newItemCategory.trim() || 'Minuman';
    const name = newItemName.trim();
    const numericAmount = Math.max(
      0,
      Math.round(Number(newItemAmount.replace(/[^\d]/g, '')) || 0)
    );
    if (!name) return;

    const currentItems = selectedInvoice.booking.invoiceItems ?? [];
    const nextItem: InvoiceExtraItem = {
      id: `inv_item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category,
      name,
      amount: numericAmount,
    };

    onUpdateBookingInvoice(selectedInvoice.booking.id, {
      invoiceItems: [...currentItems, nextItem],
    });
    setNewItemName('');
    setNewItemAmount('');
  };

  const handleUpdateExtraItem = (
    itemId: string,
    patch: Partial<Pick<InvoiceExtraItem, 'category' | 'name' | 'amount'>>
  ) => {
    if (!selectedInvoice) return;
    const currentItems = selectedInvoice.booking.invoiceItems ?? [];
    const nextItems = currentItems.map((it) =>
      it.id === itemId ? { ...it, ...patch } : it
    );
    onUpdateBookingInvoice(selectedInvoice.booking.id, {
      invoiceItems: nextItems,
    });
  };

  const handleRemoveExtraItem = (itemId: string) => {
    if (!selectedInvoice) return;
    const currentItems = selectedInvoice.booking.invoiceItems ?? [];
    onUpdateBookingInvoice(selectedInvoice.booking.id, {
      invoiceItems: currentItems.filter((it) => it.id !== itemId),
    });
  };

  const inputClass =
    'w-full px-3 py-2 rounded-xl text-xs bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)]';

  return (
    <div className="space-y-4">
      {/* Segmented Tabs: Membership vs Regular Book */}
      <div className="glass-surface rounded-2xl p-1.5 inline-flex w-full sm:w-auto gap-1">
        {(
          [
            {
              id: 'membership' as const,
              label: 'Membership',
              count: allInvoices.membership.length,
            },
            {
              id: 'regular' as const,
              label: 'Regular Book',
              count: allInvoices.regular.length,
            },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedId(null);
              }}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-md ${
                  isActive
                    ? 'bg-white/20 text-[var(--spil-accent-fg)]'
                    : 'bg-slate-900/8 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-surface rounded-2xl p-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Tagihan ({activeTab === 'membership' ? 'Membership' : 'Regular'})
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
            {formatRupiah(stats.totalAmount)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
            {stats.totalCount} invoice diterbitkan
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-3.5">
          <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            Sudah Lunas
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {formatRupiah(stats.paidAmount)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
            {stats.paidCount} invoice lunas
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-3.5">
          <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
            Belum Lunas
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold font-mono-tabular text-amber-700 dark:text-amber-400">
            {formatRupiah(stats.unpaidAmount)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
            {stats.unpaidCount} menunggu bayar
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Tarif Dasar Venue
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
            {venueSettings.hourlyRate > 0
              ? `${formatRupiah(venueSettings.hourlyRate)}/jam`
              : 'Belum diatur'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Durasi slot {venueSettings.slotDurationMinutes} menit
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="glass-surface rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <IoSearchOutline className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nomor invoice, nama pemesan, klub, item tambahan..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)]"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter bulan invoice"
            className="px-3 py-2 rounded-xl text-xs font-medium bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[var(--spil-accent)]"
          >
            <option value="all">Semua Bulan</option>
            {availableMonths.map((ym) => (
              <option key={ym} value={ym}>
                {formatBulanTahun(ym)}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl p-0.5 bg-white/80 dark:bg-slate-950/50 border border-slate-900/12 dark:border-white/14">
            {(
              [
                { id: 'all' as const, label: 'Semua' },
                { id: 'paid' as const, label: 'Lunas' },
                { id: 'unpaid' as const, label: 'Belum' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === opt.id
                    ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Master-Detail Split View */}
      {filteredInvoices.length === 0 ? (
        <div className="glass-surface rounded-2xl p-8 text-center">
          <IoReceiptOutline className="w-10 h-10 mx-auto text-slate-400 dark:text-slate-500" />
          <div className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Belum ada invoice{' '}
            {activeTab === 'membership' ? 'Membership' : 'Regular Book'}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {tabInvoices.length > 0
              ? 'Tidak ada invoice yang cocok dengan filter pencarian saat ini.'
              : 'Tambahkan jadwal booking di menu Schedule untuk menerbitkan invoice secara otomatis.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Invoice List */}
          <div className="lg:col-span-5 glass-surface rounded-2xl overflow-hidden divide-y divide-slate-900/10 dark:divide-white/10 max-h-[680px] overflow-y-auto">
            {filteredInvoices.map((inv) => {
              const isSelected =
                selectedInvoice?.booking.id === inv.booking.id;
              return (
                <button
                  key={inv.booking.id}
                  type="button"
                  onClick={() => setSelectedId(inv.booking.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--spil-accent-soft)]'
                      : 'hover:bg-white/70 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-tabular text-[11px] font-semibold text-[var(--spil-accent-text)]">
                          {inv.invoiceNumber}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                            inv.isPaid
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {inv.paymentStatusLabel}
                        </span>
                        {inv.extraItems.length > 0 && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300">
                            +{inv.extraItems.length} item
                          </span>
                        )}
                      </div>
                      {(() => {
                        const club = inv.booking.clubName.trim();
                        const hasClub = club.length > 0 && club !== '-';
                        return (
                          <div className="mt-1 min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {hasClub ? club : inv.booking.bookerName}
                            </div>
                            {hasClub && (
                              <div className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                                PIC: {inv.booking.bookerName}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <IoCalendarOutline className="w-3.5 h-3.5 shrink-0" />
                          <span>{inv.periodLabel}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <IoTimeOutline className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {inv.booking.courts.join(', ')} ({inv.totalHours}{' '}
                            jam)
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold font-mono-tabular text-slate-900 dark:text-white">
                        {formatRupiah(inv.totalAmount)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {inv.booking.paymentMethod || '-'}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Live Preview & Inline Editor */}
          {selectedInvoice && (
            <div className="lg:col-span-7 glass-surface rounded-2xl overflow-hidden">
              {/* Top Action Toolbar */}
              <div className="px-4 py-3 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-2 flex-wrap bg-white/60 dark:bg-slate-950/40">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Pratinjau Invoice
                  </div>
                  <div className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-white truncate">
                    {selectedInvoice.invoiceNumber}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowEditorPanel((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      showEditorPanel
                        ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)]'
                        : 'bg-white/90 dark:bg-slate-950/60 border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)]'
                    }`}
                  >
                    <IoOptionsOutline className="w-3.5 h-3.5" />
                    <span>
                      {showEditorPanel ? 'Tutup Editor' : 'Edit Logo & Item'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopySummary(selectedInvoice)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedId === selectedInvoice.booking.id ? (
                      <>
                        <IoCheckmarkDoneOutline className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <IoCopyOutline className="w-3.5 h-3.5" />
                        <span>Salin</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditBooking(selectedInvoice.booking)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <IoCreateOutline className="w-3.5 h-3.5" />
                    <span>Jadwal</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadBookingInvoicePdf(
                        selectedInvoice,
                        venueSettings,
                        reportTemplate,
                        userProfile,
                        resolvedSelectedPhone
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <IoDownloadOutline className="w-3.5 h-3.5" />
                    <span>Unduh PDF</span>
                  </button>
                </div>
              </div>

              {/* Editor Panel for Logo, Nama Hall, Footer, Phone, Court Price, Extra Items */}
              {showEditorPanel && (
                <div className="p-4 sm:p-5 border-b border-slate-900/10 dark:border-white/10 bg-white/55 dark:bg-slate-950/45 space-y-4">
                  {/* Branding Section */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--spil-accent-text)]">
                        Identitas &amp; Branding Invoice (Semua Invoice)
                      </span>
                      <input
                        ref={logoFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                      <div className="sm:col-span-5 flex items-center gap-2.5">
                        <div className="w-16 h-12 rounded-xl border border-slate-900/12 dark:border-white/14 bg-white flex items-center justify-center overflow-hidden shrink-0">
                          {reportTemplate.invoiceLogoDataUrl ? (
                            <img
                              src={reportTemplate.invoiceLogoDataUrl}
                              alt="Logo Invoice"
                              className="max-w-full max-h-full object-contain"
                            />
                          ) : (
                            <IoImageOutline className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                        <div className="flex flex-col gap-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => logoFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
                          >
                            <IoCloudUploadOutline className="w-3.5 h-3.5" />
                            <span>
                              {reportTemplate.invoiceLogoDataUrl
                                ? 'Ganti Logo'
                                : 'Upload Logo'}
                            </span>
                          </button>
                          {reportTemplate.invoiceLogoDataUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                onChangeReportTemplate({
                                  ...reportTemplate,
                                  invoiceLogoDataUrl: '',
                                })
                              }
                              className="text-[10.5px] font-semibold text-rose-600 dark:text-rose-400 hover:underline text-left cursor-pointer"
                            >
                              Hapus Logo
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="sm:col-span-7 space-y-2">
                        <div>
                          <label className="block text-[10.5px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                            Nama Hall di Invoice
                          </label>
                          <input
                            type="text"
                            value={reportTemplate.invoiceHallName ?? ''}
                            onChange={(e) =>
                              onChangeReportTemplate({
                                ...reportTemplate,
                                invoiceHallName: e.target.value,
                              })
                            }
                            placeholder={
                              venueSettings.venueName || 'Champions Badminton Hall'
                            }
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                            Catatan Bawah / Footer Invoice
                          </label>
                          <input
                            type="text"
                            value={reportTemplate.invoiceFooterText ?? ''}
                            onChange={(e) =>
                              onChangeReportTemplate({
                                ...reportTemplate,
                                invoiceFooterText: e.target.value,
                              })
                            }
                            placeholder={`Terimakasih sudah memesan dan bermain di ${resolvedHallName}.`}
                            className={inputClass}
                          />
                        </div>
                      </div>
                    </div>

                    {logoError && (
                      <div className="text-[11px] text-rose-600 dark:text-rose-400">
                        {logoError}
                      </div>
                    )}
                  </div>

                  {/* Per-Invoice Data Pemesan & Sewa Lapangan */}
                  <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        Data Pemesan &amp; Biaya Sewa Lapangan
                      </span>
                      {selectedInvoice.isPaid ? (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookingPaymentDate(
                              selectedInvoice.booking.id,
                              ''
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-600 dark:text-slate-300 hover:border-amber-500 cursor-pointer"
                        >
                          Tandai Belum Lunas
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookingPaymentDate(
                              selectedInvoice.booking.id,
                              getLocalIsoDate()
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          <IoCheckmarkCircleOutline className="w-3.5 h-3.5" />
                          <span>Tandai Lunas Hari Ini</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10.5px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          No. Telepon Pemesan
                        </label>
                        <input
                          type="text"
                          value={resolvedSelectedPhone}
                          onChange={(e) =>
                            onUpdateBookingInvoice(selectedInvoice.booking.id, {
                              customerPhone: e.target.value,
                            })
                          }
                          placeholder="+62 821-xxxx-xxxx"
                          className={`${inputClass} font-mono-tabular`}
                        />
                      </div>

                      <div>
                        <label className="block text-[10.5px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Biaya Sewa Lapangan (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={1000}
                          value={selectedInvoice.courtTotal}
                          onChange={(e) => {
                            const val = Math.max(
                              0,
                              Math.round(Number(e.target.value) || 0)
                            );
                            onUpdateBookingInvoice(selectedInvoice.booking.id, {
                              amount: val,
                            });
                          }}
                          className={`${inputClass} font-mono-tabular`}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Extra Items (Minuman, Shuttlecock, dll.) */}
                  <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        Item Tambahan (Minuman, Shuttlecock, dll.)
                      </span>
                      <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                        Subtotal Tambahan:{' '}
                        <strong className="text-slate-800 dark:text-slate-100">
                          {formatRupiah(selectedInvoice.extraTotal)}
                        </strong>
                      </span>
                    </div>

                    {/* Quick Category Presets */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {QUICK_EXTRA_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setNewItemCategory(cat)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                            newItemCategory.toLowerCase() === cat.toLowerCase()
                              ? 'bg-[var(--spil-accent)] border-[var(--spil-accent)] text-[var(--spil-accent-fg)]'
                              : 'bg-white/80 dark:bg-slate-950/50 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <form
                      onSubmit={handleAddExtraItem}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2"
                    >
                      <input
                        type="text"
                        value={newItemCategory}
                        onChange={(e) => setNewItemCategory(e.target.value)}
                        placeholder="Kategori"
                        className={`${inputClass} sm:col-span-3`}
                      />
                      <input
                        type="text"
                        value={newItemName}
                        onChange={(e) => setNewItemName(e.target.value)}
                        placeholder="Nama item (mis. Teh Pucuk 350ml 1)"
                        className={`${inputClass} sm:col-span-5`}
                      />
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={newItemAmount}
                        onChange={(e) => setNewItemAmount(e.target.value)}
                        placeholder="Nominal (Rp)"
                        className={`${inputClass} sm:col-span-2 font-mono-tabular`}
                      />
                      <button
                        type="submit"
                        disabled={!newItemName.trim()}
                        className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-95 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                      >
                        <IoAddOutline className="w-4 h-4" />
                        <span>Tambah</span>
                      </button>
                    </form>

                    {selectedInvoice.extraItems.length > 0 && (
                      <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                        {selectedInvoice.extraItems.map((item) => (
                          <div
                            key={item.id}
                            className="grid grid-cols-12 gap-1.5 items-center rounded-xl bg-white/75 dark:bg-slate-950/55 border border-slate-900/10 dark:border-white/10 px-2.5 py-1.5"
                          >
                            <input
                              type="text"
                              value={item.category}
                              onChange={(e) =>
                                handleUpdateExtraItem(item.id, {
                                  category: e.target.value,
                                })
                              }
                              aria-label="Kategori item"
                              className="col-span-3 px-2 py-1 rounded-lg text-[11px] bg-white dark:bg-slate-900 border border-slate-900/10 dark:border-white/12 text-slate-800 dark:text-slate-100"
                            />
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) =>
                                handleUpdateExtraItem(item.id, {
                                  name: e.target.value,
                                })
                              }
                              aria-label="Nama item"
                              className="col-span-5 px-2 py-1 rounded-lg text-[11px] bg-white dark:bg-slate-900 border border-slate-900/10 dark:border-white/12 text-slate-900 dark:text-slate-100"
                            />
                            <input
                              type="number"
                              min={0}
                              step={500}
                              value={item.amount}
                              onChange={(e) =>
                                handleUpdateExtraItem(item.id, {
                                  amount: Math.max(
                                    0,
                                    Math.round(Number(e.target.value) || 0)
                                  ),
                                })
                              }
                              aria-label="Nominal item"
                              className="col-span-3 px-2 py-1 rounded-lg text-[11px] font-mono-tabular text-right bg-white dark:bg-slate-900 border border-slate-900/10 dark:border-white/12 text-slate-900 dark:text-slate-100"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveExtraItem(item.id)}
                              title="Hapus item"
                              className="col-span-1 inline-flex items-center justify-center p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <IoTrashOutline className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div>
                      <label className="block text-[10.5px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Catatan Pembelian Tambahan (Opsional, cetak miring di bawah Total Pembayaran)
                      </label>
                      <input
                        type="text"
                        value={selectedInvoice.booking.invoiceExtraNote ?? ''}
                        onChange={(e) =>
                          onUpdateBookingInvoice(selectedInvoice.booking.id, {
                            invoiceExtraNote: e.target.value,
                          })
                        }
                        placeholder="Contoh: Pembelian Minuman dan Shuttlecock Lunas pada Jumat, 13 November 2026"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Live Champions-Style Formal Invoice Preview */}
              <div className="p-4 sm:p-5 bg-slate-100/70 dark:bg-slate-950/35">
                <InvoiceSheetPreview
                  invoice={selectedInvoice}
                  hallName={resolvedHallName}
                  logoDataUrl={reportTemplate.invoiceLogoDataUrl}
                  venueAddress={reportTemplate.venueAddress}
                  customerPhone={resolvedSelectedPhone}
                  footerText={reportTemplate.invoiceFooterText}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
