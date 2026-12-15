import React, { useEffect, useMemo, useState } from 'react';
import {
  IoCalendarOutline,
  IoCheckmarkCircleOutline,
  IoCheckmarkDoneOutline,
  IoCopyOutline,
  IoCreateOutline,
  IoDownloadOutline,
  IoReceiptOutline,
  IoSearchOutline,
  IoTimeOutline,
} from 'react-icons/io5';
import {
  ReportTemplateSettings,
  ScheduleBooking,
  UserProfile,
  VenueSettings,
} from '../types/spil';
import {
  formatBulanTahun,
  formatRupiah,
  formatTanggal,
  getLocalIsoDate,
} from '../utils/format';
import {
  buildInvoiceFromBooking,
  buildInvoiceSummaryText,
  ComputedInvoice,
  downloadBookingInvoicePdf,
} from '../utils/invoicePdf';

export type InvoiceCategoryTab = 'membership' | 'regular';
type PaymentStatusFilter = 'all' | 'paid' | 'unpaid';

interface InvoiceViewProps {
  bookings: ScheduleBooking[];
  venueSettings: VenueSettings;
  reportTemplate: ReportTemplateSettings;
  userProfile: UserProfile;
  initialCategoryTab?: InvoiceCategoryTab;
  initialSelectedBookingId?: string | null;
  onUpdateBookingPaymentDate: (bookingId: string, paymentDate: string) => void;
  onEditBooking: (booking: ScheduleBooking) => void;
}

export const InvoiceView: React.FC<InvoiceViewProps> = ({
  bookings,
  venueSettings,
  reportTemplate,
  userProfile,
  initialCategoryTab,
  initialSelectedBookingId,
  onUpdateBookingPaymentDate,
  onEditBooking,
}) => {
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
    const billable = bookings.filter((b) => b.scheduleType !== 'internal');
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
        buildInvoiceFromBooking(b, venueSettings, idx)
      ),
      regular: regularSorted.map((b, idx) =>
        buildInvoiceFromBooking(b, venueSettings, idx)
      ),
    };
  }, [bookings, venueSettings]);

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

  const handleCopySummary = async (invoice: ComputedInvoice) => {
    const text = buildInvoiceSummaryText(invoice, venueSettings);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(invoice.booking.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === invoice.booking.id ? null : prev));
      }, 2200);
    } catch {
      // Fallback via hidden textarea if clipboard API is restricted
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
            placeholder="Cari nomor invoice, nama pemesan, klub, atau lapangan..."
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
            Belum ada invoice {activeTab === 'membership' ? 'Membership' : 'Regular Book'}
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
          <div className="lg:col-span-6 glass-surface rounded-2xl overflow-hidden divide-y divide-slate-900/10 dark:divide-white/10 max-h-[620px] overflow-y-auto">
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
                      </div>
                      <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {inv.booking.bookerName}
                        {inv.booking.clubName.trim() && (
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            {' '}
                            · {inv.booking.clubName.trim()}
                          </span>
                        )}
                      </div>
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

          {/* Right: Live Formal Invoice Sheet Preview */}
          {selectedInvoice && (
            <div className="lg:col-span-6 glass-surface rounded-2xl overflow-hidden">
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
                        <span>Salin Teks</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditBooking(selectedInvoice.booking)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <IoCreateOutline className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadBookingInvoicePdf(
                        selectedInvoice,
                        venueSettings,
                        reportTemplate,
                        userProfile
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <IoDownloadOutline className="w-3.5 h-3.5" />
                    <span>Unduh PDF</span>
                  </button>
                </div>
              </div>

              {/* Invoice Document Sheet */}
              <div className="p-4 sm:p-5 space-y-4">
                {/* Kop Venue & Status */}
                <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-900/10 dark:border-white/10">
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {venueSettings.venueName || 'SPIL Arena'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {reportTemplate.venueAddress ||
                        'Sistem Pencatatan Income & Jadwal Lapangan'}
                    </div>
                    {(userProfile.phone || userProfile.email) && (
                      <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                        {[userProfile.phone, userProfile.email]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-[11px] font-bold tracking-wider uppercase text-[var(--spil-accent-text)]">
                      {selectedInvoice.category === 'membership'
                        ? 'Invoice Membership'
                        : 'Invoice Regular Book'}
                    </div>
                    <div
                      className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg ${
                        selectedInvoice.isPaid
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      <IoCheckmarkCircleOutline className="w-3.5 h-3.5" />
                      <span>{selectedInvoice.paymentStatusLabel}</span>
                    </div>
                  </div>
                </div>

                {/* Bill-To & Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl p-3 bg-white/80 dark:bg-slate-950/50 border border-slate-900/10 dark:border-white/10">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Ditagihkan Kepada
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                      {selectedInvoice.booking.bookerName}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      {selectedInvoice.booking.clubName.trim() ||
                        'Pelanggan Individu'}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Jadwal: {selectedInvoice.periodLabel}
                    </div>
                  </div>

                  <div className="sm:text-right space-y-1 text-xs">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">
                        Terbit:{' '}
                      </span>
                      <span className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                        {formatTanggal(selectedInvoice.issueDate)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">
                        Metode:{' '}
                      </span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {selectedInvoice.booking.paymentMethod || '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">
                        Tgl Bayar:{' '}
                      </span>
                      <span className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                        {selectedInvoice.booking.paymentDate
                          ? formatTanggal(selectedInvoice.booking.paymentDate)
                          : 'Menunggu pembayaran'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Line Items Table */}
                <div className="rounded-xl overflow-hidden border border-slate-900/10 dark:border-white/10">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-white/90 dark:bg-slate-950/70 border-b border-slate-900/10 dark:border-white/10 text-slate-500 dark:text-slate-400">
                        <th className="text-left font-semibold px-3 py-2">
                          Lapangan & Jam
                        </th>
                        <th className="text-center font-semibold px-2 py-2 whitespace-nowrap">
                          Durasi
                        </th>
                        <th className="text-right font-semibold px-3 py-2 whitespace-nowrap">
                          Subtotal
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/10 dark:divide-white/10">
                      {selectedInvoice.lines.map((line) => (
                        <tr key={line.court}>
                          <td className="px-3 py-2.5 align-top">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {line.court}
                            </div>
                            <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                              {line.slots.join(', ')}
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-center align-top font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {selectedInvoice.category === 'membership'
                              ? `${line.sessionDays} hr × ${line.hoursPerSession} jam`
                              : `${line.totalHours} jam`}
                          </td>
                          <td className="px-3 py-2.5 text-right align-top font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {formatRupiah(line.lineGross)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Summary & Payment Action */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
                  <div className="space-y-1.5 text-xs text-slate-500 dark:text-slate-400 flex-1">
                    {selectedInvoice.discountNote && (
                      <div>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Promo:{' '}
                        </span>
                        {selectedInvoice.discountNote}
                      </div>
                    )}
                    {selectedInvoice.booking.notes.trim() && (
                      <div>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Catatan:{' '}
                        </span>
                        {selectedInvoice.booking.notes.trim()}
                      </div>
                    )}
                    {selectedInvoice.isRescheduleTransfer && (
                      <div className="text-amber-700 dark:text-amber-300">
                        Sesi hasil reschedule dari jadwal sebelumnya (nominal Rp 0).
                      </div>
                    )}

                    <div className="pt-1">
                      {selectedInvoice.isPaid ? (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookingPaymentDate(
                              selectedInvoice.booking.id,
                              ''
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-600 dark:text-slate-300 hover:border-amber-500 hover:text-amber-700 dark:hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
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
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <IoCheckmarkCircleOutline className="w-4 h-4" />
                          <span>Tandai Lunas Hari Ini</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="w-full sm:w-64 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                      <span>Subtotal ({selectedInvoice.totalHours} jam)</span>
                      <span className="font-mono-tabular font-medium">
                        {formatRupiah(selectedInvoice.subtotal)}
                      </span>
                    </div>
                    {selectedInvoice.discountAmount > 0 && (
                      <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                        <span>
                          Diskon
                          {selectedInvoice.discountLabel
                            ? ` (${selectedInvoice.discountLabel})`
                            : ''}
                        </span>
                        <span className="font-mono-tabular font-medium">
                          -{formatRupiah(selectedInvoice.discountAmount)}
                        </span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Total Tagihan
                      </span>
                      <span className="text-base font-bold font-mono-tabular text-[var(--spil-accent-text)]">
                        {formatRupiah(selectedInvoice.totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
