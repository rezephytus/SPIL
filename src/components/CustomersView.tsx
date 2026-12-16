import React, { useEffect, useMemo, useState } from 'react';
import {
  IoCalendarOutline,
  IoCallOutline,
  IoCheckmarkOutline,
  IoCreateOutline,
  IoMailOutline,
  IoPeopleOutline,
  IoReceiptOutline,
  IoSearchOutline,
  IoTimeOutline,
} from 'react-icons/io5';
import {
  CustomerContact,
  ScheduleBooking,
  VenueSettings,
} from '../types/spil';
import {
  formatBulanTahun,
  formatRupiah,
  formatTanggal,
  getLocalIsoMonth,
} from '../utils/format';
import {
  buildCustomerKey,
  buildInvoiceFromBooking,
  ComputedInvoice,
} from '../utils/invoicePdf';
import { InvoiceCategoryTab } from './InvoiceView';

export type CustomerCategoryTab = 'regular' | 'membership';
type CustomerSortMode = 'totalSpent' | 'lastActivity' | 'bookingCount' | 'name';

interface AggregatedCustomer {
  key: string;
  bookerName: string;
  clubName: string;
  category: CustomerCategoryTab;
  invoices: ComputedInvoice[];
  bookingCount: number;
  totalHours: number;
  totalSpent: number;
  unpaidCount: number;
  unpaidAmount: number;
  favoriteCourt: string;
  preferredPaymentMethod: string;
  lastActivityIso: string; // YYYY-MM-DD or YYYY-MM-01
  lastPeriodLabel: string;
  activeThisMonth: boolean;
  routineDays: string[];
  latestDiscountLabel: string;
}

interface CustomersViewProps {
  bookings: ScheduleBooking[];
  venueSettings: VenueSettings;
  customerContacts: Record<string, CustomerContact>;
  onSaveCustomerContact: (contact: CustomerContact) => void;
  onEditBooking: (booking: ScheduleBooking) => void;
  onOpenInvoiceForBooking: (
    category: InvoiceCategoryTab,
    bookingId: string
  ) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  bookings,
  venueSettings,
  customerContacts,
  onSaveCustomerContact,
  onEditBooking,
  onOpenInvoiceForBooking,
}) => {
  const [activeTab, setActiveTab] = useState<CustomerCategoryTab>('regular');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<CustomerSortMode>('totalSpent');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const [isEditingContact, setIsEditingContact] = useState(false);
  const [draftPhone, setDraftPhone] = useState('');
  const [draftEmail, setDraftEmail] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const currentMonth = getLocalIsoMonth();

  const aggregatedByTab = useMemo(() => {
    const buildForCategory = (
      category: CustomerCategoryTab
    ): AggregatedCustomer[] => {
      const relevant = bookings.filter((b) => b.scheduleType === category);
      const grouped = new Map<string, ScheduleBooking[]>();

      for (const b of relevant) {
        const key = buildCustomerKey(b.bookerName, b.clubName);
        const list = grouped.get(key) ?? [];
        list.push(b);
        grouped.set(key, list);
      }

      const customers: AggregatedCustomer[] = [];
      let seq = 0;

      for (const [key, list] of grouped.entries()) {
        const sortedBookings = [...list].sort((a, b) => {
          const dateA =
            category === 'membership'
              ? `${a.membershipMonth || a.playDate.slice(0, 7)}-01`
              : a.playDate;
          const dateB =
            category === 'membership'
              ? `${b.membershipMonth || b.playDate.slice(0, 7)}-01`
              : b.playDate;
          return dateB.localeCompare(dateA) || b.createdAt - a.createdAt;
        });

        const invoices = sortedBookings.map((b) =>
          buildInvoiceFromBooking(b, venueSettings, seq++)
        );

        const courtCounter = new Map<string, number>();
        const methodCounter = new Map<string, number>();
        const routineDaySet = new Set<string>();
        let totalHours = 0;
        let totalSpent = 0;
        let unpaidCount = 0;
        let unpaidAmount = 0;
        let activeThisMonth = false;

        for (const inv of invoices) {
          totalHours += inv.totalHours;
          totalSpent += inv.totalAmount;
          if (!inv.isPaid) {
            unpaidCount += 1;
            unpaidAmount += inv.totalAmount;
          }

          const ym =
            category === 'membership'
              ? inv.booking.membershipMonth || inv.booking.playDate.slice(0, 7)
              : inv.booking.playDate.slice(0, 7);
          if (ym === currentMonth) {
            activeThisMonth = true;
          }

          for (const c of inv.booking.courts) {
            courtCounter.set(c, (courtCounter.get(c) ?? 0) + 1);
          }
          if (inv.booking.paymentMethod) {
            methodCounter.set(
              inv.booking.paymentMethod,
              (methodCounter.get(inv.booking.paymentMethod) ?? 0) + 1
            );
          }
          for (const d of inv.booking.membershipDays ?? []) {
            routineDaySet.add(d);
          }
        }

        const favoriteCourt =
          Array.from(courtCounter.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ??
          '-';
        const preferredPaymentMethod =
          Array.from(methodCounter.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ??
          '-';

        const latest = invoices[0];
        const lastActivityIso =
          category === 'membership'
            ? `${latest.booking.membershipMonth || latest.booking.playDate.slice(0, 7)}-01`
            : latest.booking.playDate;
        const lastPeriodLabel =
          category === 'membership'
            ? formatBulanTahun(
                latest.booking.membershipMonth ||
                  latest.booking.playDate.slice(0, 7)
              )
            : formatTanggal(latest.booking.playDate);

        customers.push({
          key,
          bookerName: sortedBookings[0].bookerName,
          clubName: sortedBookings[0].clubName.trim(),
          category,
          invoices,
          bookingCount: invoices.length,
          totalHours,
          totalSpent,
          unpaidCount,
          unpaidAmount,
          favoriteCourt,
          preferredPaymentMethod,
          lastActivityIso,
          lastPeriodLabel,
          activeThisMonth,
          routineDays: Array.from(routineDaySet),
          latestDiscountLabel: latest.discountLabel,
        });
      }

      return customers;
    };

    return {
      regular: buildForCategory('regular'),
      membership: buildForCategory('membership'),
    };
  }, [bookings, venueSettings, currentMonth]);

  const tabCustomers = aggregatedByTab[activeTab];

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = tabCustomers.filter((cust) => {
      if (!q) return true;
      const contact = customerContacts[cust.key];
      const haystack = [
        cust.bookerName,
        cust.clubName,
        cust.favoriteCourt,
        cust.routineDays.join(' '),
        contact?.phone ?? '',
        contact?.email ?? '',
        contact?.notes ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    return [...filtered].sort((a, b) => {
      switch (sortMode) {
        case 'lastActivity':
          return b.lastActivityIso.localeCompare(a.lastActivityIso);
        case 'bookingCount':
          return b.bookingCount - a.bookingCount || b.totalSpent - a.totalSpent;
        case 'name': {
          const nameA =
            a.clubName && a.clubName !== '-' ? a.clubName : a.bookerName;
          const nameB =
            b.clubName && b.clubName !== '-' ? b.clubName : b.bookerName;
          return nameA.localeCompare(nameB);
        }
        case 'totalSpent':
        default:
          return b.totalSpent - a.totalSpent || b.bookingCount - a.bookingCount;
      }
    });
  }, [tabCustomers, searchQuery, sortMode, customerContacts]);

  const stats = useMemo(() => {
    let activeMonthCount = 0;
    let totalHours = 0;
    let totalSpent = 0;
    for (const c of tabCustomers) {
      if (c.activeThisMonth) activeMonthCount += 1;
      totalHours += c.totalHours;
      totalSpent += c.totalSpent;
    }
    return {
      totalCustomers: tabCustomers.length,
      activeMonthCount,
      totalHours,
      totalSpent,
    };
  }, [tabCustomers]);

  const selectedCustomer: AggregatedCustomer | null = useMemo(() => {
    if (filteredCustomers.length === 0) return null;
    if (selectedKey) {
      const match = filteredCustomers.find((c) => c.key === selectedKey);
      if (match) return match;
    }
    return filteredCustomers[0];
  }, [filteredCustomers, selectedKey]);

  const activeContact = selectedCustomer
    ? customerContacts[selectedCustomer.key]
    : undefined;

  useEffect(() => {
    setIsEditingContact(false);
    setSavedNotice(false);
    if (selectedCustomer) {
      const existing = customerContacts[selectedCustomer.key];
      setDraftPhone(existing?.phone ?? '');
      setDraftEmail(existing?.email ?? '');
      setDraftNotes(existing?.notes ?? '');
    }
  }, [selectedCustomer?.key, customerContacts]);

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    onSaveCustomerContact({
      key: selectedCustomer.key,
      bookerName: selectedCustomer.bookerName,
      clubName: selectedCustomer.clubName,
      phone: draftPhone.trim(),
      email: draftEmail.trim(),
      notes: draftNotes.trim(),
      updatedAt: Date.now(),
    });
    setIsEditingContact(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Segmented Tabs: Regular vs Membership */}
      <div className="glass-surface rounded-2xl p-1.5 inline-flex w-full sm:w-auto gap-1">
        {(
          [
            {
              id: 'regular' as const,
              label: 'Regular',
              count: aggregatedByTab.regular.length,
            },
            {
              id: 'membership' as const,
              label: 'Membership',
              count: aggregatedByTab.membership.length,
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
                setSelectedKey(null);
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
            Total Pelanggan {activeTab === 'regular' ? 'Regular' : 'Membership'}
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
            {stats.totalCustomers}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Terdata dari jadwal aktif
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-3.5">
          <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            Aktif Bulan Ini
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {stats.activeMonthCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {formatBulanTahun(currentMonth)}
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Jam Bermain
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
            {stats.totalHours} jam
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Akumulasi seluruh sesi
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Nilai Transaksi
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold font-mono-tabular text-[var(--spil-accent-text)]">
            {formatRupiah(stats.totalSpent)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Kategori {activeTab === 'regular' ? 'Regular' : 'Membership'}
          </div>
        </div>
      </div>

      {/* Search & Sort Bar */}
      <div className="glass-surface rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <IoSearchOutline className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama pelanggan, klub, nomor HP, atau lapangan..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)]"
          />
        </div>

        <select
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as CustomerSortMode)}
          aria-label="Urutkan pelanggan"
          className="px-3 py-2 rounded-xl text-xs font-medium bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[var(--spil-accent)]"
        >
          <option value="totalSpent">Urutkan: Nilai Transaksi</option>
          <option value="lastActivity">Urutkan: Aktivitas Terbaru</option>
          <option value="bookingCount">Urutkan: Jumlah Booking</option>
          <option value="name">Urutkan: Nama A–Z</option>
        </select>
      </div>

      {/* Master-Detail Split View */}
      {filteredCustomers.length === 0 ? (
        <div className="glass-surface rounded-2xl p-8 text-center">
          <IoPeopleOutline className="w-10 h-10 mx-auto text-slate-400 dark:text-slate-500" />
          <div className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Belum ada pelanggan{' '}
            {activeTab === 'regular' ? 'Regular' : 'Membership'}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {tabCustomers.length > 0
              ? 'Tidak ada pelanggan yang cocok dengan kata kunci pencarian.'
              : 'Data pelanggan otomatis terhimpun dari setiap jadwal booking yang tercatat.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Customer List */}
          <div className="lg:col-span-6 glass-surface rounded-2xl overflow-hidden divide-y divide-slate-900/10 dark:divide-white/10 max-h-[620px] overflow-y-auto">
            {filteredCustomers.map((cust) => {
              const isSelected = selectedCustomer?.key === cust.key;
              const contact = customerContacts[cust.key];
              const club = cust.clubName.trim();
              const hasClub = club.length > 0 && club !== '-';
              const primaryName = hasClub ? club : cust.bookerName;
              return (
                <button
                  key={cust.key}
                  type="button"
                  onClick={() => setSelectedKey(cust.key)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--spil-accent-soft)]'
                      : 'hover:bg-white/70 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-xl bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] flex items-center justify-center font-display text-xs font-bold shrink-0">
                        {getInitials(primaryName)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {primaryName}
                          </span>
                          {cust.activeThisMonth && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              Aktif
                            </span>
                          )}
                          {cust.unpaidCount > 0 && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              {cust.unpaidCount} belum lunas
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {hasClub
                            ? `PIC: ${cust.bookerName}`
                            : 'Pelanggan Individu'}
                          {contact?.phone ? ` · ${contact.phone}` : ''}
                        </div>

                        <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                          <span>
                            {cust.bookingCount}{' '}
                            {activeTab === 'membership' ? 'paket' : 'booking'}
                          </span>
                          <span className="font-mono-tabular">
                            {cust.totalHours} jam
                          </span>
                          <span>Favorit: {cust.favoriteCourt}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold font-mono-tabular text-slate-900 dark:text-white">
                        {formatRupiah(cust.totalSpent)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {cust.lastPeriodLabel}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Customer Detail & Booking History */}
          {selectedCustomer && (
            <div className="lg:col-span-6 glass-surface rounded-2xl overflow-hidden">
              {/* Customer Profile Header */}
              <div className="p-4 sm:p-5 border-b border-slate-900/10 dark:border-white/10 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  {(() => {
                    const selectedClub = selectedCustomer.clubName.trim();
                    const selectedHasClub =
                      selectedClub.length > 0 && selectedClub !== '-';
                    const headerPrimary = selectedHasClub
                      ? selectedClub
                      : selectedCustomer.bookerName;
                    return (
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-2xl bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] flex items-center justify-center font-display text-base font-bold shrink-0">
                          {getInitials(headerPrimary)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-base font-bold text-slate-900 dark:text-white truncate">
                            {headerPrimary}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {selectedHasClub
                              ? `PIC: ${selectedCustomer.bookerName}`
                              : 'Pelanggan Individu'}{' '}
                            ·{' '}
                            {activeTab === 'membership'
                              ? 'Member Rutin'
                              : 'Pelanggan Regular'}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <button
                    type="button"
                    onClick={() => setIsEditingContact((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <IoCreateOutline className="w-3.5 h-3.5" />
                    <span>{isEditingContact ? 'Batal' : 'Edit Kontak'}</span>
                  </button>
                </div>

                {/* Contact Info / Inline Editor */}
                {isEditingContact ? (
                  <form
                    onSubmit={handleSaveContact}
                    className="rounded-xl p-3 bg-white/80 dark:bg-slate-950/50 border border-slate-900/10 dark:border-white/10 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                          No. Telepon / WhatsApp
                        </label>
                        <input
                          type="tel"
                          value={draftPhone}
                          onChange={(e) => setDraftPhone(e.target.value)}
                          placeholder="0812-xxxx-xxxx"
                          className="w-full px-3 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-950/70 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--spil-accent)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                          Email
                        </label>
                        <input
                          type="email"
                          value={draftEmail}
                          onChange={(e) => setDraftEmail(e.target.value)}
                          placeholder="email@klub.id"
                          className="w-full px-3 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-950/70 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--spil-accent)]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Catatan Pelanggan
                      </label>
                      <input
                        type="text"
                        value={draftNotes}
                        onChange={(e) => setDraftNotes(e.target.value)}
                        placeholder="Preferensi lapangan, PIC klub, dll."
                        className="w-full px-3 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-950/70 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--spil-accent)]"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] cursor-pointer whitespace-nowrap"
                      >
                        <IoCheckmarkOutline className="w-3.5 h-3.5" />
                        <span>Simpan Kontak</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                      <IoCallOutline className="w-3.5 h-3.5 text-slate-400" />
                      <span>{activeContact?.phone || 'Belum ada no. telp'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <IoMailOutline className="w-3.5 h-3.5 text-slate-400" />
                      <span>{activeContact?.email || 'Belum ada email'}</span>
                    </span>
                    {savedNotice && (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Kontak tersimpan
                      </span>
                    )}
                    {activeContact?.notes && (
                      <div className="w-full text-[11px] text-slate-500 dark:text-slate-400">
                        Catatan: {activeContact.notes}
                      </div>
                    )}
                  </div>
                )}

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl p-2.5 bg-white/80 dark:bg-slate-950/50 border border-slate-900/10 dark:border-white/10">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Total Belanja
                    </div>
                    <div className="mt-0.5 font-bold font-mono-tabular text-slate-900 dark:text-white">
                      {formatRupiah(selectedCustomer.totalSpent)}
                    </div>
                  </div>
                  <div className="rounded-xl p-2.5 bg-white/80 dark:bg-slate-950/50 border border-slate-900/10 dark:border-white/10">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Total Sesi & Jam
                    </div>
                    <div className="mt-0.5 font-bold font-mono-tabular text-slate-900 dark:text-white">
                      {selectedCustomer.bookingCount}x ·{' '}
                      {selectedCustomer.totalHours} jam
                    </div>
                  </div>
                  <div className="rounded-xl p-2.5 bg-white/80 dark:bg-slate-950/50 border border-slate-900/10 dark:border-white/10 col-span-2 sm:col-span-1">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {activeTab === 'membership'
                        ? 'Hari Rutin'
                        : 'Lapangan & Metode'}
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900 dark:text-white truncate">
                      {activeTab === 'membership'
                        ? selectedCustomer.routineDays.join(', ') || '-'
                        : `${selectedCustomer.favoriteCourt} · ${selectedCustomer.preferredPaymentMethod}`}
                    </div>
                  </div>
                </div>
              </div>

              {/* Booking History List */}
              <div className="p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Riwayat{' '}
                    {activeTab === 'membership'
                      ? 'Paket Membership'
                      : 'Booking Regular'}
                  </h4>
                  <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                    {selectedCustomer.invoices.length} catatan
                  </span>
                </div>

                <div className="divide-y divide-slate-900/10 dark:divide-white/10 rounded-xl border border-slate-900/10 dark:border-white/10 overflow-hidden bg-white/60 dark:bg-slate-950/40 max-h-[340px] overflow-y-auto">
                  {selectedCustomer.invoices.map((inv) => (
                    <div
                      key={inv.booking.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                            <IoCalendarOutline className="w-3.5 h-3.5 text-[var(--spil-accent-text)]" />
                            <span>{inv.periodLabel}</span>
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

                        <div className="mt-1 flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <IoTimeOutline className="w-3.5 h-3.5" />
                            <span>
                              {inv.lines
                                .map(
                                  (l) => `${l.court} (${l.slots.join(', ')})`
                                )
                                .join(' · ')}
                            </span>
                          </span>
                        </div>

                        <div className="mt-0.5 text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300">
                          {formatRupiah(inv.totalAmount)} ·{' '}
                          {inv.booking.paymentMethod || '-'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenInvoiceForBooking(
                              activeTab === 'membership'
                                ? 'membership'
                                : 'regular',
                              inv.booking.id
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <IoReceiptOutline className="w-3.5 h-3.5 text-[var(--spil-accent-text)]" />
                          <span>Invoice</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditBooking(inv.booking)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <IoCreateOutline className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
