import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  IoAddOutline,
  IoAppsOutline,
  IoCalendarOutline,
  IoHomeOutline,
  IoWalletOutline,
} from 'react-icons/io5';
import { BookingPrefill, EntryModal } from './components/EntryModal';
import { MoreSubTab, MoreView } from './components/MoreView';
import { OverviewView } from './components/OverviewView';
import { ScheduleView } from './components/ScheduleView';
import {
  NavTab,
  ScheduleBooking,
  SpilEntry,
  ThemeSettings,
  VenueSettings,
} from './types/spil';
import {
  buildSampleEntries,
  loadBookings,
  loadEntries,
  loadThemeSettings,
  loadVenueSettings,
  saveBookings,
  saveEntries,
  saveThemeSettings,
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
  moreSubTab: MoreSubTab;
  modalOpen: boolean;
}

export default function App() {
  const [entries, setEntries] = useState<SpilEntry[]>(() => loadEntries());
  const [bookings, setBookings] = useState<ScheduleBooking[]>(() =>
    loadBookings()
  );
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [moreSubTab, setMoreSubTab] = useState<MoreSubTab>('locations');
  const [themeSettings, setThemeSettings] = useState<ThemeSettings>(() =>
    loadThemeSettings()
  );
  const [venueSettings, setVenueSettings] = useState<VenueSettings>(() =>
    loadVenueSettings()
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<ScheduleBooking | null>(
    null
  );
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
      moreSubTab: 'locations',
      modalOpen: false,
    };

    if (!window.history.state?.spilNav) {
      window.history.replaceState(initialState, '');
    }

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as Partial<AppHistoryState> | null;
      if (state && state.spilNav) {
        setActiveTab(state.tab ?? 'home');
        setMoreSubTab(state.moreSubTab ?? 'locations');
        const nextModal = Boolean(state.modalOpen);
        setModalOpen(nextModal);
        modalPushedRef.current = nextModal;
        if (!nextModal) {
          setEditingBooking(null);
          setBookingPrefill(null);
        }
      } else {
        setActiveTab('home');
        setMoreSubTab('locations');
        setModalOpen(false);
        setEditingBooking(null);
        setBookingPrefill(null);
        modalPushedRef.current = false;
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const pushNavHistory = useCallback(
    (nextTab: NavTab, nextMoreSubTab: MoreSubTab, nextModalOpen: boolean) => {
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
      if (nextTab === activeTab && !modalOpen) return;
      setActiveTab(nextTab);
      setModalOpen(false);
      setEditingBooking(null);
      modalPushedRef.current = false;
      pushNavHistory(nextTab, moreSubTab, false);
    },
    [activeTab, modalOpen, moreSubTab, pushNavHistory]
  );

  const navigateMoreSubTab = useCallback(
    (nextSubTab: MoreSubTab) => {
      if (nextSubTab === moreSubTab && activeTab === 'more') return;
      setMoreSubTab(nextSubTab);
      pushNavHistory('more', nextSubTab, false);
    },
    [activeTab, moreSubTab, pushNavHistory]
  );

  const handleOpenAdd = useCallback(() => {
    setEditingBooking(null);
    setBookingPrefill(null);
    setModalOpen(true);
    modalPushedRef.current = true;
    pushNavHistory(activeTab, moreSubTab, true);
  }, [activeTab, moreSubTab, pushNavHistory]);

  const handleOpenEditBooking = useCallback(
    (booking: ScheduleBooking) => {
      setBookingPrefill(null);
      setEditingBooking(booking);
      setModalOpen(true);
      modalPushedRef.current = true;
      pushNavHistory(activeTab, moreSubTab, true);
    },
    [activeTab, moreSubTab, pushNavHistory]
  );

  const handleQuickBookSlot = useCallback(
    (playDate: string, court: string, timeSlot: string) => {
      setEditingBooking(null);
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
      setBookingPrefill(null);
      modalPushedRef.current = false;
    }
  }, []);

  const handleSaveBooking = (
    data: Omit<ScheduleBooking, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (existingId) {
      setBookings((prev) =>
        prev.map((item) =>
          item.id === existingId ? { ...item, ...data } : item
        )
      );
      return;
    }

    const bookingId = `spil-jadwal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newBooking: ScheduleBooking = {
      ...data,
      id: bookingId,
      createdAt: Date.now(),
    };
    setBookings((prev) => [newBooking, ...prev]);

    if (data.scheduleType !== 'internal' && data.amount > 0) {
      const categoryLabel =
        data.scheduleType === 'membership' ? 'Membership' : 'Regular';
      const entryMethod =
        data.paymentMethod === 'Tunai' ||
        data.paymentMethod === 'QRIS' ||
        data.paymentMethod === 'Transfer'
          ? data.paymentMethod
          : 'Transfer';
      const incomeEntry: SpilEntry = {
        id: `spil-inc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: 'income',
        date: data.paymentDate || data.playDate,
        title: `Jadwal ${categoryLabel} · ${data.bookerName}`,
        category: 'Setoran Lapangan',
        location: data.courts.join(', '),
        amount: data.amount,
        method: entryMethod,
        pic: data.bookerName,
        notes: `${data.timeSlots.join(', ')}${data.clubName ? ` · Klub: ${data.clubName}` : ''}`,
        createdAt: Date.now(),
      };
      setEntries((prev) => [incomeEntry, ...prev]);
    }
  };

  const handleDeleteBooking = (id: string) => {
    setBookings((prev) => prev.filter((item) => item.id !== id));
  };

  const handleImportEntries = (imported: SpilEntry[]) => {
    setEntries(imported);
  };

  const handleResetSample = () => {
    setEntries(buildSampleEntries());
  };

  const handleClearAll = () => {
    setEntries([]);
    setBookings([]);
  };

  const isHomeTab = activeTab === 'home';
  const isScheduleTab = activeTab === 'schedule';

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`relative flex flex-col bg-[#d6e0ec] dark:bg-[#03060f] text-slate-900 dark:text-slate-100 transition-colors duration-200 ${
          isScheduleTab ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
        }`}
      >
        <div
          className={`relative z-10 flex flex-col ${
            isScheduleTab ? 'h-full min-h-0' : 'min-h-screen'
          }`}
        >
          {/* Clean Top Bar: SPIL Brand Only (exact 56px / h-14 height for flush sticky stacking) */}
          <header
            className={`shrink-0 h-14 sticky top-0 z-30 px-4 sm:px-8 flex items-center ${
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
            </div>
          </header>

          {/* Main Content Area with smooth tab transitions */}
          <main
            className={`flex-1 max-w-[1320px] w-full mx-auto ${
              isHomeTab
                ? 'px-4 sm:px-8 pt-0 pb-36 lg:pb-28'
                : isScheduleTab
                  ? 'min-h-0 flex flex-col px-4 sm:px-8 pt-4 sm:pt-6 pb-[74px]'
                  : 'p-4 sm:p-8 pb-36 lg:pb-28'
            }`}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: isHomeTab ? 0 : 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: isHomeTab ? 0 : -8 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className={
                  isScheduleTab ? 'flex-1 min-h-0 flex flex-col' : undefined
                }
              >
                {activeTab === 'home' && <OverviewView entries={entries} />}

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
                    onChangeThemeSettings={setThemeSettings}
                    onChangeVenueSettings={setVenueSettings}
                    onDeleteBooking={handleDeleteBooking}
                    onChangeSubTab={navigateMoreSubTab}
                    onAddNew={handleOpenAdd}
                    onImportEntries={handleImportEntries}
                    onResetSample={handleResetSample}
                    onClearAll={handleClearAll}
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
          prefill={bookingPrefill}
          bookings={bookings}
          venueSettings={venueSettings}
          onClose={handleCloseModal}
          onSaveBooking={handleSaveBooking}
        />
      </div>
    </MotionConfig>
  );
}
