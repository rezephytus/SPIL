import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  IoAddOutline,
  IoAppsOutline,
  IoCalendarOutline,
  IoDownloadOutline,
  IoHomeOutline,
  IoWalletOutline,
} from 'react-icons/io5';
import { FullSpilBackupPayload } from './components/BackupRestoreView';
import { PeriodMode } from './components/CashflowChart';
import {
  BookingPrefill,
  EntryModal,
  RescheduleBookingPayload,
} from './components/EntryModal';
import { ExportReportModal } from './components/ExportReportModal';
import { LoginView } from './components/LoginView';
import { LogoutConfirmModal } from './components/LogoutConfirmModal';
import { MoreSubTab, MoreView } from './components/MoreView';
import { OverviewView } from './components/OverviewView';
import { ScheduleView } from './components/ScheduleView';
import {
  CustomerContact,
  NavTab,
  ReportTemplateSettings,
  ScheduleBooking,
  ScheduleSlotContext,
  SpilEntry,
  StaffMember,
  ThemeSettings,
  UserProfile,
  VenueSettings,
} from './types/spil';
import { formatTanggalPendek } from './utils/format';
import {
  buildSampleBookings,
  buildSampleEntries,
  loadBookings,
  loadCustomerContacts,
  loadEntries,
  loadReportTemplate,
  loadSessionLoggedOut,
  loadStaffMembers,
  loadThemeSettings,
  loadUserProfile,
  loadVenueSettings,
  saveBookings,
  saveCustomerContacts,
  saveEntries,
  saveReportTemplate,
  saveSessionLoggedOut,
  saveStaffMembers,
  saveThemeSettings,
  saveUserProfile,
  saveVenueSettings,
} from './utils/storage';
import { applyThemeVariables } from './utils/theme';

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: IoHomeOutline },
  { id: 'schedule', label: 'Schedule', icon: IoCalendarOutline },
  { id: 'more', label: 'Lainnya', icon: IoAppsOutline },
];

interface AppHistoryState {
  spilNav: true;
  tab: NavTab;
  moreSubTab: MoreSubTab | null;
  modalOpen: boolean;
}

const VALID_MORE_SUBTABS: MoreSubTab[] = [
  'invoice',
  'customers',
  'profile',
  'backup',
  'template',
  'staff',
  'venue',
  'themes',
];

function sanitizeMoreSubTab(raw: unknown): MoreSubTab | null {
  if (raw === null || raw === undefined) return null;
  return typeof raw === 'string' && VALID_MORE_SUBTABS.includes(raw as MoreSubTab)
    ? (raw as MoreSubTab)
    : null;
}

export default function App() {
  const [entries, setEntries] = useState<SpilEntry[]>(() => loadEntries());
  const [bookings, setBookings] = useState<ScheduleBooking[]>(() =>
    loadBookings()
  );
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [moreSubTab, setMoreSubTab] = useState<MoreSubTab | null>(null);
  const [themeSettings, setThemeSettings] = useState<ThemeSettings>(() =>
    loadThemeSettings()
  );
  const [venueSettings, setVenueSettings] = useState<VenueSettings>(() =>
    loadVenueSettings()
  );
  const [userProfile, setUserProfile] = useState<UserProfile>(() =>
    loadUserProfile()
  );
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>(() =>
    loadStaffMembers()
  );
  const [reportTemplate, setReportTemplate] = useState<ReportTemplateSettings>(
    () => loadReportTemplate()
  );
  const [customerContacts, setCustomerContacts] = useState<
    Record<string, CustomerContact>
  >(() => loadCustomerContacts());
  const [isLoggedOut, setIsLoggedOut] = useState<boolean>(() =>
    loadSessionLoggedOut()
  );
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [activeOperatorName, setActiveOperatorName] = useState<string | null>(
    null
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [homePeriod, setHomePeriod] = useState<PeriodMode>('monthly');
  const [homePeriodOffset, setHomePeriodOffset] = useState<number>(0);
  const [editingBooking, setEditingBooking] = useState<ScheduleBooking | null>(
    null
  );
  const [editSlotContext, setEditSlotContext] =
    useState<ScheduleSlotContext | null>(null);
  const [bookingPrefill, setBookingPrefill] = useState<BookingPrefill | null>(
    null
  );
  const modalPushedRef = useRef(false);

  useEffect(() => {
    saveEntries(entries);
  }, [entries]);

  useEffect(() => {
    saveBookings(bookings);
  }, [bookings]);

  useEffect(() => {
    saveVenueSettings(venueSettings);
  }, [venueSettings]);

  useEffect(() => {
    saveUserProfile(userProfile);
  }, [userProfile]);

  useEffect(() => {
    saveStaffMembers(staffMembers);
  }, [staffMembers]);

  useEffect(() => {
    saveReportTemplate(reportTemplate);
  }, [reportTemplate]);

  useEffect(() => {
    saveCustomerContacts(customerContacts);
  }, [customerContacts]);

  useEffect(() => {
    saveSessionLoggedOut(isLoggedOut);
  }, [isLoggedOut]);

  // Sync theme mode (system/light/dark) and custom theme variables
  useEffect(() => {
    saveThemeSettings(themeSettings);
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldBeDark =
        themeSettings.mode === 'dark' ||
        (themeSettings.mode === 'system' && mediaQuery.matches);
      document.documentElement.classList.toggle('dark', shouldBeDark);
      applyThemeVariables(themeSettings, shouldBeDark);
    };

    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [themeSettings]);

  // Initialize browser history state and listen to hardware/browser Back button
  useEffect(() => {
    const initialState: AppHistoryState = {
      spilNav: true,
      tab: 'home',
      moreSubTab: null,
      modalOpen: false,
    };

    if (!window.history.state?.spilNav) {
      window.history.replaceState(initialState, '');
    }

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as Partial<AppHistoryState> | null;
      if (state && state.spilNav) {
        setActiveTab(state.tab ?? 'home');
        setMoreSubTab(sanitizeMoreSubTab(state.moreSubTab));
        const nextModal = Boolean(state.modalOpen);
        setModalOpen(nextModal);
        modalPushedRef.current = nextModal;
        if (!nextModal) {
          setEditingBooking(null);
          setEditSlotContext(null);
          setBookingPrefill(null);
        }
      } else {
        setActiveTab('home');
        setMoreSubTab(null);
        setModalOpen(false);
        setEditingBooking(null);
        setEditSlotContext(null);
        setBookingPrefill(null);
        modalPushedRef.current = false;
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const pushNavHistory = useCallback(
    (
      nextTab: NavTab,
      nextMoreSubTab: MoreSubTab | null,
      nextModalOpen: boolean
    ) => {
      const nextState: AppHistoryState = {
        spilNav: true,
        tab: nextTab,
        moreSubTab: nextMoreSubTab,
        modalOpen: nextModalOpen,
      };
      window.history.pushState(nextState, '');
    },
    []
  );

  const navigateToTab = useCallback(
    (nextTab: NavTab) => {
      if (nextTab === 'more' && activeTab === 'more' && moreSubTab !== null) {
        setMoreSubTab(null);
        pushNavHistory('more', null, false);
        return;
      }
      if (nextTab === activeTab && !modalOpen) return;
      const targetSubTab = nextTab === 'more' ? null : moreSubTab;
      if (nextTab === 'more') {
        setMoreSubTab(null);
      }
      setActiveTab(nextTab);
      setModalOpen(false);
      setEditingBooking(null);
      setEditSlotContext(null);
      modalPushedRef.current = false;
      pushNavHistory(nextTab, targetSubTab, false);
    },
    [activeTab, modalOpen, moreSubTab, pushNavHistory]
  );

  const navigateMoreSubTab = useCallback(
    (nextSubTab: MoreSubTab | null) => {
      if (nextSubTab === moreSubTab && activeTab === 'more') return;
      setMoreSubTab(nextSubTab);
      pushNavHistory('more', nextSubTab, false);
    },
    [activeTab, moreSubTab, pushNavHistory]
  );

  const handleOpenAdd = useCallback(() => {
    setEditingBooking(null);
    setEditSlotContext(null);
    setBookingPrefill(null);
    setModalOpen(true);
    modalPushedRef.current = true;
    pushNavHistory(activeTab, moreSubTab, true);
  }, [activeTab, moreSubTab, pushNavHistory]);

  const handleOpenEditBooking = useCallback(
    (booking: ScheduleBooking, slotContext?: ScheduleSlotContext) => {
      setBookingPrefill(null);
      setEditingBooking(booking);
      setEditSlotContext(slotContext ?? null);
      setModalOpen(true);
      modalPushedRef.current = true;
      pushNavHistory(activeTab, moreSubTab, true);
    },
    [activeTab, moreSubTab, pushNavHistory]
  );

  const handleQuickBookSlot = useCallback(
    (playDate: string, court: string, timeSlot: string) => {
      setEditingBooking(null);
      setEditSlotContext(null);
      setBookingPrefill({ playDate, court, timeSlot });
      setModalOpen(true);
      modalPushedRef.current = true;
      pushNavHistory(activeTab, moreSubTab, true);
    },
    [activeTab, moreSubTab, pushNavHistory]
  );

  const handleCloseModal = useCallback(() => {
    if (modalPushedRef.current && window.history.state?.modalOpen) {
      modalPushedRef.current = false;
      window.history.back();
    } else {
      setModalOpen(false);
      setEditingBooking(null);
      setEditSlotContext(null);
      setBookingPrefill(null);
      modalPushedRef.current = false;
    }
  }, []);

  const handleSaveBooking = (
    data: Omit<ScheduleBooking, 'id' | 'createdAt'>,
    existingId?: string,
    multiplePlayDates?: string[]
  ) => {
    if (existingId) {
      setBookings((prev) =>
        prev.map((item) =>
          item.id === existingId ? { ...item, ...data } : item
        )
      );
      return;
    }

    const datesToCreate =
      multiplePlayDates && multiplePlayDates.length > 0
        ? Array.from(new Set(multiplePlayDates)).sort((a, b) =>
            a.localeCompare(b)
          )
        : [data.playDate];

    const baseNow = Date.now();
    const createdBookings: ScheduleBooking[] = datesToCreate.map(
      (targetPlayDate, idx) => ({
        ...data,
        playDate: targetPlayDate,
        id: `spil-jadwal-${baseNow}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: baseNow - idx,
      })
    );

    setBookings((prev) => [...createdBookings, ...prev]);

    if (data.scheduleType !== 'internal' && data.amount > 0) {
      const categoryLabel =
        data.scheduleType === 'membership' ? 'Membership' : 'Regular';
      const entryMethod =
        data.paymentMethod === 'Tunai' ||
        data.paymentMethod === 'QRIS' ||
        data.paymentMethod === 'Transfer'
          ? data.paymentMethod
          : 'Transfer';
      const createdEntries: SpilEntry[] = datesToCreate.map(
        (targetPlayDate, idx) => ({
          id: `spil-inc-${baseNow}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          type: 'income',
          date: data.paymentDate || targetPlayDate,
          title: `Jadwal ${categoryLabel} · ${data.bookerName}`,
          category: 'Setoran Lapangan',
          location: data.courts.join(', '),
          amount: data.amount,
          method: entryMethod,
          pic: data.bookerName,
          notes: `${data.timeSlots.join(', ')}${data.clubName ? ` · Klub: ${data.clubName}` : ''}`,
          createdAt: baseNow - idx,
        })
      );
      setEntries((prev) => [...createdEntries, ...prev]);
    }
  };

  const handleRescheduleBooking = (payload: RescheduleBookingPayload) => {
    setBookings((prev) => {
      const original = prev.find((b) => b.id === payload.originalBookingId);
      if (!original) return prev;

      const baseNow = Date.now();
      const originLabel = `Reschedule dari ${formatTanggalPendek(payload.sourceDate)} · ${payload.sourceCourt} (${payload.sourceSlots.join(', ')})`;
      const resolvedNote = payload.notes || originLabel;

      if (original.scheduleType === 'membership') {
        const nextExcluded = [
          ...(original.excludedSlots ?? []),
          ...payload.sourceSlots.map((slot) => ({
            date: payload.sourceDate,
            court: payload.sourceCourt,
            timeSlot: slot,
          })),
        ];

        const movedBooking: ScheduleBooking = {
          id: `spil-jadwal-${baseNow}-${Math.random().toString(36).slice(2, 7)}`,
          scheduleType: 'regular',
          playDate: payload.targetDate,
          bookerName: original.bookerName,
          clubName: original.clubName,
          courts: [payload.targetCourt],
          timeSlots: payload.targetSlots,
          courtTimeSlots: { [payload.targetCourt]: payload.targetSlots },
          paymentMethod: original.paymentMethod,
          paymentDate: original.paymentDate,
          amount: 0,
          notes: resolvedNote,
          createdAt: baseNow,
        };

        const updatedPrev = prev.map((b) =>
          b.id === original.id ? { ...b, excludedSlots: nextExcluded } : b
        );
        return [movedBooking, ...updatedPrev];
      }

      // Regular or Internal booking: keep unselected courts/hours on original, split moved hours to new booking
      const nextCourtTimeSlots: Record<string, string[]> = {};
      let totalOriginalSlots = 0;

      for (const c of original.courts) {
        const currentSlots =
          original.courtTimeSlots?.[c] ?? original.timeSlots;
        totalOriginalSlots += currentSlots.length;
        if (c === payload.sourceCourt) {
          const remaining = currentSlots.filter(
            (s) => !payload.sourceSlots.includes(s)
          );
          if (remaining.length > 0) {
            nextCourtTimeSlots[c] = remaining;
          }
        } else if (currentSlots.length > 0) {
          nextCourtTimeSlots[c] = currentSlots;
        }
      }

      const remainingCourts = original.courts.filter(
        (c) => (nextCourtTimeSlots[c]?.length ?? 0) > 0
      );

      // If every slot was moved, update the original booking in-place
      if (remainingCourts.length === 0) {
        return prev.map((b) =>
          b.id === original.id
            ? {
                ...b,
                playDate: payload.targetDate,
                courts: [payload.targetCourt],
                timeSlots: payload.targetSlots,
                courtTimeSlots: {
                  [payload.targetCourt]: payload.targetSlots,
                },
                notes: payload.notes || b.notes,
              }
            : b
        );
      }

      const remainingUnionSlots = Array.from(
        new Set(remainingCourts.flatMap((c) => nextCourtTimeSlots[c] ?? []))
      );
      const movedAmount =
        original.amount > 0
          ? Math.round(
              (original.amount * payload.sourceSlots.length) /
                Math.max(1, totalOriginalSlots)
            )
          : 0;
      const remainingAmount = Math.max(0, original.amount - movedAmount);

      const movedBooking: ScheduleBooking = {
        id: `spil-jadwal-${baseNow}-${Math.random().toString(36).slice(2, 7)}`,
        scheduleType: original.scheduleType,
        playDate: payload.targetDate,
        bookerName: original.bookerName,
        clubName: original.clubName,
        courts: [payload.targetCourt],
        timeSlots: payload.targetSlots,
        courtTimeSlots: { [payload.targetCourt]: payload.targetSlots },
        paymentMethod: original.paymentMethod,
        paymentDate: original.paymentDate,
        discountType: original.discountType,
        discountValue: original.discountValue,
        discountScope: original.discountScope,
        discountNote: original.discountNote,
        amount: movedAmount,
        notes: resolvedNote,
        createdAt: baseNow,
      };

      const updatedPrev = prev.map((b) =>
        b.id === original.id
          ? {
              ...b,
              courts: remainingCourts,
              timeSlots: remainingUnionSlots,
              courtTimeSlots: nextCourtTimeSlots,
              amount: remainingAmount,
            }
          : b
      );

      return [movedBooking, ...updatedPrev];
    });
  };

  const handleRestoreBackup = (payload: Partial<FullSpilBackupPayload>) => {
    if (payload.entries) setEntries(payload.entries);
    if (payload.bookings) setBookings(payload.bookings);
    if (payload.venueSettings) setVenueSettings(payload.venueSettings);
    if (payload.themeSettings) setThemeSettings(payload.themeSettings);
    if (payload.staffMembers) setStaffMembers(payload.staffMembers);
    if (payload.reportTemplate) setReportTemplate(payload.reportTemplate);
    if (payload.userProfile) setUserProfile(payload.userProfile);
  };

  const handleResetSample = () => {
    setEntries(buildSampleEntries());
    setBookings(buildSampleBookings());
  };

  const handleSaveCustomerContact = useCallback((contact: CustomerContact) => {
    setCustomerContacts((prev) => ({
      ...prev,
      [contact.key]: contact,
    }));
  }, []);

  const handleUpdateBookingPaymentDate = useCallback(
    (bookingId: string, paymentDate: string) => {
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId ? { ...item, paymentDate } : item
        )
      );
    },
    []
  );

  const handleClearAll = () => {
    setEntries([]);
    setBookings([]);
  };

  const handleConfirmLogout = () => {
    setLogoutModalOpen(false);
    setActiveOperatorName(null);
    setIsLoggedOut(true);
  };

  const handleLogin = (selectedName: string) => {
    setActiveOperatorName(selectedName);
    setIsLoggedOut(false);
  };

  const isHomeTab = activeTab === 'home';
  const isScheduleTab = activeTab === 'schedule';
  const isMoreMenuLocked = activeTab === 'more' && moreSubTab === null;

  if (isLoggedOut) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginView
          profile={userProfile}
          staffMembers={staffMembers}
          venueSettings={venueSettings}
          onLogin={handleLogin}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`relative flex flex-col bg-white dark:bg-[#03060f] text-slate-900 dark:text-slate-100 transition-colors duration-200 ${
          isScheduleTab || isMoreMenuLocked
            ? 'h-[100dvh] overflow-hidden'
            : 'min-h-screen'
        }`}
      >
        <div
          className={`relative z-10 flex flex-col ${
            isScheduleTab || isMoreMenuLocked
              ? 'h-full min-h-0'
              : 'min-h-screen'
          }`}
        >
          {/* Fixed Top Header: SPIL Brand across all tabs & submenus */}
          <header
            className={`fixed top-0 inset-x-0 h-14 z-30 px-4 sm:px-8 flex items-center ${
              isHomeTab
                ? 'bg-transparent border-b-0'
                : 'glass-header'
            }`}
          >
            <div className="max-w-[1320px] w-full mx-auto flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] flex items-center justify-center shrink-0 transition-colors duration-200">
                  <IoWalletOutline className="w-4 h-4" />
                </div>
                <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                  SPIL
                </span>
              </div>

              {isHomeTab && (
                <motion.button
                  type="button"
                  onClick={() => setExportModalOpen(true)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  aria-label="Export Laporan"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold glass-surface text-slate-800 dark:text-slate-100 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <IoDownloadOutline className="w-4 h-4 text-[var(--spil-accent-text)] shrink-0" />
                  <span>Export</span>
                </motion.button>
              )}
            </div>
          </header>

          {/* Main Content Area with smooth tab transitions */}
          <main
            className={`flex-1 max-w-[1320px] w-full mx-auto ${
              isHomeTab
                ? 'px-4 sm:px-8 pt-14 pb-36 lg:pb-28'
                : isScheduleTab
                  ? 'min-h-0 flex flex-col px-4 sm:px-8 pt-[72px] sm:pt-[80px] pb-[74px]'
                  : isMoreMenuLocked
                    ? 'min-h-0 flex flex-col px-4 sm:px-8 pt-[116px] sm:pt-[124px] pb-[84px]'
                    : 'px-4 sm:px-8 pt-[116px] sm:pt-[128px] pb-36 lg:pb-28'
            }`}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{
                  opacity: 0,
                  y: isHomeTab || activeTab === 'more' ? 0 : 10,
                }}
                animate={{ opacity: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  y: isHomeTab || activeTab === 'more' ? 0 : -8,
                }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className={
                  isScheduleTab || isMoreMenuLocked
                    ? 'flex-1 min-h-0 flex flex-col'
                    : undefined
                }
              >
                {activeTab === 'home' && (
                  <OverviewView
                    entries={entries}
                    bookings={bookings}
                    period={homePeriod}
                    periodOffset={homePeriodOffset}
                    onChangePeriod={setHomePeriod}
                    onChangePeriodOffset={setHomePeriodOffset}
                  />
                )}

                {activeTab === 'schedule' && (
                  <ScheduleView
                    bookings={bookings}
                    venueSettings={venueSettings}
                    onEditBooking={handleOpenEditBooking}
                    onQuickBook={handleQuickBookSlot}
                  />
                )}

                {activeTab === 'more' && (
                  <MoreView
                    entries={entries}
                    bookings={bookings}
                    subTab={moreSubTab}
                    themeSettings={themeSettings}
                    venueSettings={venueSettings}
                    userProfile={userProfile}
                    staffMembers={staffMembers}
                    reportTemplate={reportTemplate}
                    customerContacts={customerContacts}
                    onChangeThemeSettings={setThemeSettings}
                    onChangeVenueSettings={setVenueSettings}
                    onChangeUserProfile={setUserProfile}
                    onChangeStaffMembers={setStaffMembers}
                    onChangeReportTemplate={setReportTemplate}
                    onSaveCustomerContact={handleSaveCustomerContact}
                    onUpdateBookingPaymentDate={handleUpdateBookingPaymentDate}
                    onEditBooking={(booking) => handleOpenEditBooking(booking)}
                    onChangeSubTab={navigateMoreSubTab}
                    onRestoreBackup={handleRestoreBackup}
                    onResetSample={handleResetSample}
                    onClearAll={handleClearAll}
                    onOpenExport={() => setExportModalOpen(true)}
                    onRequestLogout={() => setLogoutModalOpen(true)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Floating Action Button (FAB): Icon-only '+', hidden on Lainnya tab */}
        <AnimatePresence>
          {activeTab !== 'more' && (
            <motion.button
              key="spil-fab"
              type="button"
              onClick={handleOpenAdd}
              aria-label="Tambah Jadwal"
              title="Tambah Jadwal"
              initial={{ opacity: 0, scale: 0.8, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 12 }}
              whileHover={{ scale: 1.06, y: -2 }}
              whileTap={{ scale: 0.94 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="fixed bottom-[5.25rem] right-4 lg:bottom-3.5 lg:right-6 z-30 w-12 h-12 rounded-2xl inline-flex items-center justify-center bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] shadow-lg cursor-pointer"
            >
              <IoAddOutline className="w-6 h-6 stroke-[2.5]" />
            </motion.button>
          )}
        </AnimatePresence>

        {/* Fixed Bottom Navbar with smooth sliding active indicator */}
        <nav
          aria-label="Navigasi utama"
          className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-md glass-bottom-nav rounded-2xl p-1.5 shadow-lg"
        >
          <div className="grid grid-cols-3 gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToTab(item.id)}
                  className={`relative flex flex-row items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'text-[var(--spil-accent-fg)] font-semibold'
                      : 'text-slate-900 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="bottom-nav-pill"
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl bg-[var(--spil-accent)]"
                    />
                  )}
                  <Icon className="relative z-10 w-[18px] h-[18px] shrink-0" />
                  <span className="relative z-10 truncate max-w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Tambah / Ubah Jadwal Modal */}
        <EntryModal
          isOpen={modalOpen}
          editingBooking={editingBooking}
          editSlotContext={editSlotContext}
          prefill={bookingPrefill}
          bookings={bookings}
          venueSettings={venueSettings}
          onClose={handleCloseModal}
          onSaveBooking={handleSaveBooking}
          onRescheduleBooking={handleRescheduleBooking}
        />

        {/* Konfirmasi Export Report Modal */}
        <ExportReportModal
          isOpen={exportModalOpen}
          entries={entries}
          bookings={bookings}
          venueName={venueSettings.venueName}
          initialRangeMode={
            activeTab === 'more'
              ? reportTemplate.defaultRangeMode
              : homePeriod
          }
          initialPeriodOffset={homePeriodOffset}
          reportTemplate={reportTemplate}
          onClose={() => setExportModalOpen(false)}
        />

        {/* Konfirmasi Logout Modal */}
        <LogoutConfirmModal
          isOpen={logoutModalOpen}
          operatorName={activeOperatorName || userProfile.fullName}
          venueName={venueSettings.venueName}
          onCancel={() => setLogoutModalOpen(false)}
          onConfirm={handleConfirmLogout}
        />
      </div>
    </MotionConfig>
  );
}
