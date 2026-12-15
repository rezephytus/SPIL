import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  animate,
  AnimatePresence,
  motion,
  PanInfo,
  useMotionValue,
} from 'motion/react';
import {
  IoCheckmarkOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
  IoCloseOutline,
  IoSwapHorizontalOutline,
} from 'react-icons/io5';
import {
  DEFAULT_VENUE_PAYMENT_OPTIONS,
  ScheduleBooking,
  ScheduleType,
  VenueSettings,
} from '../types/spil';
import {
  buildVenueCourtNames,
  generateOperationalTimeSlots,
  getLocalIsoDate,
  getLocalIsoMonth,
  getOccupiedTimeSlots,
} from '../utils/format';
import { GlassDatePicker } from './GlassDatePicker';
import { GlassDaysDropdown } from './GlassDaysDropdown';
import { GlassMonthPicker } from './GlassMonthPicker';

export interface BookingPrefill {
  playDate: string;
  court: string;
  timeSlot: string;
}

interface EntryModalProps {
  isOpen: boolean;
  editingBooking: ScheduleBooking | null;
  prefill?: BookingPrefill | null;
  bookings: ScheduleBooking[];
  venueSettings: VenueSettings;
  onClose: () => void;
  onSaveBooking: (
    data: Omit<ScheduleBooking, 'id' | 'createdAt'>,
    existingId?: string
  ) => void;
}

const SCHEDULE_TABS: { id: ScheduleType; label: string }[] = [
  { id: 'regular', label: 'Regular' },
  { id: 'membership', label: 'Membership' },
  { id: 'internal', label: 'Internal' },
];

export const EntryModal: React.FC<EntryModalProps> = ({
  isOpen,
  editingBooking,
  prefill,
  bookings,
  venueSettings,
  onClose,
  onSaveBooking,
}) => {
  const [scheduleType, setScheduleType] = useState<ScheduleType>('regular');
  const [playDate, setPlayDate] = useState<string>(getLocalIsoDate());
  const [membershipMonth, setMembershipMonth] = useState<string>(
    getLocalIsoMonth()
  );
  const [membershipDays, setMembershipDays] = useState<string[]>([]);
  const [bookerName, setBookerName] = useState<string>('');
  const [clubName, setClubName] = useState<string>('');
  const [selectedCourts, setSelectedCourts] = useState<string[]>([]);
  const [courtSlotsMap, setCourtSlotsMap] = useState<Record<string, string[]>>(
    {}
  );
  const [unassignedSlots, setUnassignedSlots] = useState<string[]>([]);
  const [syncHours, setSyncHours] = useState<boolean>(true);
  const [activeCourtIndex, setActiveCourtIndex] = useState<number>(0);

  const [paymentMethod, setPaymentMethod] = useState<string>(
    DEFAULT_VENUE_PAYMENT_OPTIONS[0]
  );
  const [paymentDate, setPaymentDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');

  // Horizontal gesture carousel state for Jam Main across multiple courts
  const jamViewportRef = useRef<HTMLDivElement | null>(null);
  const [jamPanelWidth, setJamPanelWidth] = useState<number>(0);
  const jamCarouselX = useMotionValue(0);
  const jamAnimRef = useRef<ReturnType<typeof animate> | null>(null);
  const isJamDraggingRef = useRef(false);

  const courtOptions = useMemo(
    () => buildVenueCourtNames(venueSettings.courtCount),
    [venueSettings.courtCount]
  );

  const orderedSelectedCourts = useMemo(
    () => courtOptions.filter((c) => selectedCourts.includes(c)),
    [courtOptions, selectedCourts]
  );

  const timeSlotOptions = useMemo(
    () => generateOperationalTimeSlots(venueSettings),
    [venueSettings]
  );

  const paymentOptions = useMemo(
    () =>
      venueSettings.paymentOptions.length > 0
        ? venueSettings.paymentOptions
        : DEFAULT_VENUE_PAYMENT_OPTIONS,
    [venueSettings.paymentOptions]
  );

  // Initialize modal state on open
  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setActiveCourtIndex(0);
    jamCarouselX.set(0);

    if (editingBooking) {
      setScheduleType(editingBooking.scheduleType);
      setPlayDate(editingBooking.playDate);
      setMembershipMonth(
        editingBooking.membershipMonth ||
          editingBooking.playDate.slice(0, 7) ||
          getLocalIsoMonth()
      );
      setMembershipDays(editingBooking.membershipDays ?? []);
      setBookerName(editingBooking.bookerName);
      setClubName(editingBooking.clubName);
      setSelectedCourts(editingBooking.courts);

      const nextMap: Record<string, string[]> = {};
      for (const c of editingBooking.courts) {
        nextMap[c] =
          editingBooking.courtTimeSlots?.[c] ?? [...editingBooking.timeSlots];
      }
      setCourtSlotsMap(nextMap);
      setUnassignedSlots([...editingBooking.timeSlots]);

      const firstKey = editingBooking.courts[0];
      const firstVal = firstKey ? (nextMap[firstKey] ?? []).join(',') : '';
      const allSame =
        editingBooking.courts.length <= 1 ||
        editingBooking.courts.every(
          (c) => (nextMap[c] ?? []).join(',') === firstVal
        );
      setSyncHours(allSame);

      setPaymentMethod(
        paymentOptions.includes(editingBooking.paymentMethod)
          ? editingBooking.paymentMethod
          : paymentOptions[0]
      );
      setPaymentDate(editingBooking.paymentDate);
      setNotes(editingBooking.notes);
    } else if (prefill) {
      setScheduleType('regular');
      setPlayDate(prefill.playDate || getLocalIsoDate());
      setMembershipMonth(
        (prefill.playDate || getLocalIsoDate()).slice(0, 7) ||
          getLocalIsoMonth()
      );
      setMembershipDays([]);
      setBookerName('');
      setClubName('');
      setSelectedCourts(prefill.court ? [prefill.court] : []);
      setCourtSlotsMap(
        prefill.court && prefill.timeSlot
          ? { [prefill.court]: [prefill.timeSlot] }
          : {}
      );
      setUnassignedSlots(prefill.timeSlot ? [prefill.timeSlot] : []);
      setSyncHours(true);
      setPaymentMethod(paymentOptions[0]);
      setPaymentDate('');
      setNotes('');
    } else {
      setScheduleType('regular');
      setPlayDate(getLocalIsoDate());
      setMembershipMonth(getLocalIsoMonth());
      setMembershipDays([]);
      setBookerName('');
      setClubName('');
      setSelectedCourts([]);
      setCourtSlotsMap({});
      setUnassignedSlots([]);
      setSyncHours(true); // Defaultnya Samakan Jam
      setPaymentMethod(paymentOptions[0]);
      setPaymentDate(''); // Default kosong, diisi otomatis tanggal input saat disimpan
      setNotes('');
    }
  }, [isOpen, editingBooking, prefill, paymentOptions, jamCarouselX]);

  // Lock page scroll behind modal
  useEffect(() => {
    if (!isOpen) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverscroll =
      document.documentElement.style.overscrollBehavior;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;

    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.overscrollBehavior = 'none';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Measure Jam Main carousel viewport width accurately
  useEffect(() => {
    if (!isOpen) return;
    const el = jamViewportRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setJamPanelWidth(el.clientWidth);
      }
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isOpen, orderedSelectedCourts.length]);

  // Clamp activeCourtIndex when courts change
  useEffect(() => {
    if (orderedSelectedCourts.length === 0) {
      setActiveCourtIndex(0);
    } else if (activeCourtIndex >= orderedSelectedCourts.length) {
      setActiveCourtIndex(orderedSelectedCourts.length - 1);
    }
  }, [orderedSelectedCourts.length, activeCourtIndex]);

  // Animate Jam carousel x smoothly when activeCourtIndex or panel width updates
  useEffect(() => {
    if (orderedSelectedCourts.length <= 1 || jamPanelWidth <= 0) {
      jamCarouselX.set(0);
      return;
    }
    const targetX = -activeCourtIndex * jamPanelWidth;
    jamAnimRef.current?.stop();
    jamAnimRef.current = animate(jamCarouselX, targetX, {
      type: 'spring',
      stiffness: 380,
      damping: 34,
      mass: 0.8,
      onComplete: () => {
        jamAnimRef.current = null;
      },
    });
  }, [
    activeCourtIndex,
    jamPanelWidth,
    orderedSelectedCourts.length,
    jamCarouselX,
  ]);

  // Occupied slots computed per individual court
  const occupiedSlotsByCourt = useMemo(() => {
    const map: Record<string, Map<string, string>> = {};
    for (const court of orderedSelectedCourts) {
      map[court] = getOccupiedTimeSlots({
        bookings,
        timeSlots: timeSlotOptions,
        selectedCourts: [court],
        scheduleType,
        playDate,
        membershipMonth,
        membershipDays,
        ignoreBookingId: editingBooking?.id,
      });
    }
    return map;
  }, [
    bookings,
    timeSlotOptions,
    orderedSelectedCourts,
    scheduleType,
    playDate,
    membershipMonth,
    membershipDays,
    editingBooking?.id,
  ]);

  // Union of occupied slots across all selected courts (used when Samakan Jam is active on panel 0)
  const syncedUnionOccupied = useMemo(() => {
    const union = new Map<string, string>();
    for (const court of orderedSelectedCourts) {
      const courtMap = occupiedSlotsByCourt[court];
      if (!courtMap) continue;
      courtMap.forEach((reason, slot) => {
        if (!union.has(slot)) {
          union.set(slot, reason);
        }
      });
    }
    return union;
  }, [orderedSelectedCourts, occupiedSlotsByCourt]);

  // Automatically strip any slot that conflicts for its court
  useEffect(() => {
    if (orderedSelectedCourts.length === 0) return;
    setCourtSlotsMap((prev) => {
      let changed = false;
      const next: Record<string, string[]> = { ...prev };
      for (const court of orderedSelectedCourts) {
        const occupied = occupiedSlotsByCourt[court];
        const current = next[court] ?? [];
        const filtered = occupied
          ? current.filter((s) => !occupied.has(s))
          : current;
        if (filtered.length !== current.length) {
          next[court] = filtered;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [orderedSelectedCourts, occupiedSlotsByCourt]);

  const toggleCourt = (court: string) => {
    const isCurrentlySelected = selectedCourts.includes(court);
    if (isCurrentlySelected) {
      setSelectedCourts((prev) => prev.filter((c) => c !== court));
      return;
    }

    const nextSelected = courtOptions.filter(
      (c) => c === court || selectedCourts.includes(c)
    );
    const firstCourt = orderedSelectedCourts[0];
    const seedSlots = firstCourt
      ? (courtSlotsMap[firstCourt] ?? [])
      : unassignedSlots;

    const courtOccupied = getOccupiedTimeSlots({
      bookings,
      timeSlots: timeSlotOptions,
      selectedCourts: [court],
      scheduleType,
      playDate,
      membershipMonth,
      membershipDays,
      ignoreBookingId: editingBooking?.id,
    });

    const filteredSeed = seedSlots.filter((s) => !courtOccupied.has(s));

    setSelectedCourts(nextSelected);
    setCourtSlotsMap((prev) => ({
      ...prev,
      [court]:
        syncHours && firstCourt
          ? filteredSeed
          : (prev[court] ?? filteredSeed),
    }));
  };

  const handleToggleSyncHours = () => {
    const nextSync = !syncHours;
    setSyncHours(nextSync);

    if (nextSync && orderedSelectedCourts.length >= 2) {
      const baseCourt = orderedSelectedCourts[0];
      const baseSlots = (courtSlotsMap[baseCourt] ?? []).filter(
        (s) => !syncedUnionOccupied.has(s)
      );
      setCourtSlotsMap((prev) => {
        const next = { ...prev };
        for (const court of orderedSelectedCourts) {
          next[court] = [...baseSlots];
        }
        return next;
      });
      setActiveCourtIndex(0);
    }
  };

  const toggleTimeSlotForCourt = (
    court: string | null,
    courtIdx: number,
    slot: string,
    occupiedMap: Map<string, string>
  ) => {
    if (isJamDraggingRef.current) return;
    if (occupiedMap.has(slot)) return;

    if (!court) {
      setUnassignedSlots((prev) =>
        prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot]
      );
      return;
    }

    // If synced across 2+ courts and user edits on court 0 -> propagate to all selected courts
    if (syncHours && orderedSelectedCourts.length >= 2 && courtIdx === 0) {
      const current = courtSlotsMap[court] ?? [];
      const nextSlots = current.includes(slot)
        ? current.filter((s) => s !== slot)
        : timeSlotOptions.filter((s) => s === slot || current.includes(s));

      setCourtSlotsMap((prev) => {
        const next = { ...prev };
        for (const c of orderedSelectedCourts) {
          next[c] = [...nextSlots];
        }
        return next;
      });
      return;
    }

    // If synced was ON and user swiped to another court (idx > 0) and taps a slot -> detach sync so they can set custom hours for that court
    if (syncHours && orderedSelectedCourts.length >= 2 && courtIdx > 0) {
      setSyncHours(false);
    }

    setCourtSlotsMap((prev) => {
      const current = prev[court] ?? [];
      const nextSlots = current.includes(slot)
        ? current.filter((s) => s !== slot)
        : timeSlotOptions.filter((s) => s === slot || current.includes(s));
      return {
        ...prev,
        [court]: nextSlots,
      };
    });
  };

  const goToCourtIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(
        0,
        Math.min(orderedSelectedCourts.length - 1, nextIdx)
      );
      setActiveCourtIndex(clamped);
    },
    [orderedSelectedCourts.length]
  );

  const handleJamPanStart = () => {
    if (orderedSelectedCourts.length <= 1) return;
    jamAnimRef.current?.stop();
    jamAnimRef.current = null;
    if (jamViewportRef.current && jamViewportRef.current.clientWidth > 0) {
      setJamPanelWidth(jamViewportRef.current.clientWidth);
    }
    isJamDraggingRef.current = false;
  };

  const handleJamPan = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (orderedSelectedCourts.length <= 1) return;
    const width = jamViewportRef.current?.clientWidth || jamPanelWidth || 320;
    if (Math.abs(info.offset.x) > 6) {
      isJamDraggingRef.current = true;
    }

    const baseX = -activeCourtIndex * width;
    let delta = info.offset.x;
    const atStart = activeCourtIndex === 0 && delta > 0;
    const atEnd =
      activeCourtIndex === orderedSelectedCourts.length - 1 && delta < 0;

    if (atStart || atEnd) {
      delta *= 0.25;
    } else {
      delta = Math.max(-width, Math.min(width, delta));
    }

    jamCarouselX.set(baseX + delta);
  };

  const handleJamPanEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (orderedSelectedCourts.length <= 1) return;
    const width = jamViewportRef.current?.clientWidth || jamPanelWidth || 320;
    const swipeThreshold = Math.max(42, width * 0.18);
    const velocityThreshold = 250;

    let nextIndex = activeCourtIndex;
    if (
      (info.offset.x < -swipeThreshold || info.velocity.x < -velocityThreshold) &&
      activeCourtIndex < orderedSelectedCourts.length - 1
    ) {
      nextIndex = activeCourtIndex + 1;
    } else if (
      (info.offset.x > swipeThreshold || info.velocity.x > velocityThreshold) &&
      activeCourtIndex > 0
    ) {
      nextIndex = activeCourtIndex - 1;
    }

    if (nextIndex !== activeCourtIndex) {
      setActiveCourtIndex(nextIndex);
    } else {
      jamAnimRef.current = animate(jamCarouselX, -activeCourtIndex * width, {
        type: 'spring',
        stiffness: 420,
        damping: 34,
      });
    }

    setTimeout(() => {
      isJamDraggingRef.current = false;
    }, 80);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (scheduleType === 'membership') {
      if (!membershipMonth) {
        setError('Bulan membership wajib dipilih.');
        return;
      }
      if (membershipDays.length === 0) {
        setError('Pilih minimal 1 hari untuk jadwal membership.');
        return;
      }
    } else if (!playDate) {
      setError('Tanggal main wajib dipilih.');
      return;
    }

    if (!bookerName.trim()) {
      setError('Nama pemesan wajib diisi.');
      return;
    }
    if (orderedSelectedCourts.length === 0) {
      setError('Pilih minimal 1 lapangan yang hendak dipesan.');
      return;
    }

    const finalCourtTimeSlots: Record<string, string[]> = {};
    const unionSlotsSet = new Set<string>();

    for (let i = 0; i < orderedSelectedCourts.length; i++) {
      const court = orderedSelectedCourts[i];
      const sourceSlots =
        syncHours && i > 0
          ? courtSlotsMap[orderedSelectedCourts[0]] ?? []
          : courtSlotsMap[court] ?? [];
      const occupied = occupiedSlotsByCourt[court];
      const validSlots = timeSlotOptions.filter(
        (s) => sourceSlots.includes(s) && !occupied?.has(s)
      );

      if (validSlots.length === 0) {
        setActiveCourtIndex(i);
        setError(`Pilih minimal 1 jam main untuk ${court}.`);
        return;
      }

      finalCourtTimeSlots[court] = validSlots;
      for (const s of validSlots) {
        unionSlotsSet.add(s);
      }
    }

    const unionTimeSlots = timeSlotOptions.filter((s) =>
      unionSlotsSet.has(s)
    );

    const inputTodayIso = getLocalIsoDate(0);
    const resolvedPaymentDate =
      scheduleType === 'internal'
        ? ''
        : paymentDate.trim() || inputTodayIso;

    onSaveBooking(
      {
        scheduleType,
        playDate:
          scheduleType === 'membership' ? `${membershipMonth}-01` : playDate,
        membershipMonth:
          scheduleType === 'membership' ? membershipMonth : undefined,
        membershipDays:
          scheduleType === 'membership' ? membershipDays : undefined,
        bookerName: bookerName.trim(),
        clubName: clubName.trim(), // Tetap '' jika kosong, di pelaporan tampil '-'
        courts: orderedSelectedCourts,
        timeSlots: unionTimeSlots,
        courtTimeSlots: finalCourtTimeSlots,
        paymentMethod,
        paymentDate: resolvedPaymentDate,
        amount: editingBooking?.amount ?? 0,
        notes: notes.trim(),
      },
      editingBooking?.id
    );
    onClose();
  };

  const inputBaseClass =
    'w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors';

  const activeCourt =
    orderedSelectedCourts[activeCourtIndex] ?? orderedSelectedCourts[0] ?? null;

  const renderSlotGrid = (
    court: string | null,
    courtIdx: number,
    occupiedMap: Map<string, string>,
    slots: string[]
  ) => (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {timeSlotOptions.map((slot) => {
          const conflictReason = occupiedMap.get(slot);
          const isDisabled = Boolean(conflictReason);
          const checked = !isDisabled && slots.includes(slot);
          return (
            <label
              key={slot}
              title={conflictReason}
              aria-disabled={isDisabled}
              className={`min-h-[44px] flex items-center justify-center text-center px-2.5 py-2.5 rounded-xl border text-xs font-mono-tabular transition-colors select-none whitespace-nowrap ${
                isDisabled
                  ? 'bg-slate-900/[0.06] dark:bg-slate-950/30 border-slate-900/5 dark:border-white/5 text-slate-400 dark:text-slate-600 line-through opacity-50 cursor-not-allowed'
                  : checked
                    ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold cursor-pointer'
                    : 'bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)] cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={isDisabled}
                onChange={() =>
                  toggleTimeSlotForCourt(court, courtIdx, slot, occupiedMap)
                }
                className="sr-only"
              />
              <span>{slot}</span>
            </label>
          );
        })}
      </div>
      {occupiedMap.size > 0 && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
          Jam yang dicoret sudah terisi pada{' '}
          {court ? court : 'lapangan yang dipilih'}.
        </p>
      )}
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="spil-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[var(--spil-blur,8px)] overscroll-none"
          role="dialog"
          aria-modal="true"
          aria-labelledby="spil-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
        >
          <motion.div
            key="spil-modal-card"
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="glass-modal w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-900/10 dark:border-white/10">
              <div>
                <h2
                  id="spil-modal-title"
                  className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
                >
                  {editingBooking ? 'Ubah Jadwal' : 'Tambah Jadwal'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {venueSettings.venueName} · Atur jadwal lapangan, jam main, dan pembayaran
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup formulir"
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <IoCloseOutline className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <form
              onSubmit={handleSubmit}
              className="p-6 space-y-5 overflow-y-auto overscroll-contain flex-1"
            >
              {/* 3-Tab Switcher: Regular | Membership | Internal */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/10 dark:border-white/10">
                {SCHEDULE_TABS.map((tab) => {
                  const active = scheduleType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setError('');
                        setScheduleType(tab.id);
                      }}
                      className={`relative py-2.5 px-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'text-[var(--spil-accent-fg)] font-semibold'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="modal-schedule-type-pill"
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

              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300"
                  >
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Tanggal Main (Regular/Internal) vs Bulan + Hari Dropdown (Membership) */}
              <AnimatePresence mode="wait" initial={false}>
                {scheduleType === 'membership' ? (
                  <motion.div
                    key="membership-date-row"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                  >
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Bulan Membership
                      </label>
                      <GlassMonthPicker
                        value={membershipMonth}
                        onChange={setMembershipMonth}
                        ariaLabel="Pilih bulan membership"
                        align="left"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Hari Main
                      </label>
                      <GlassDaysDropdown
                        selectedDays={membershipDays}
                        onChange={setMembershipDays}
                        ariaLabel="Pilih hari membership"
                      />
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="single-date-row"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Tanggal Main
                    </label>
                    <GlassDatePicker
                      value={playDate}
                      onChange={setPlayDate}
                      ariaLabel="Pilih tanggal main"
                      align="left"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Nama Pemesan & Nama Klub */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Nama Pemesan
                  </label>
                  <input
                    type="text"
                    value={bookerName}
                    onChange={(e) => setBookerName(e.target.value)}
                    placeholder="Contoh: Raka Pratama"
                    className={inputBaseClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Nama Klub{' '}
                    <span className="text-slate-500 dark:text-slate-400 font-normal">
                      (Opsional)
                    </span>
                  </label>
                  <input
                    type="text"
                    value={clubName}
                    onChange={(e) => setClubName(e.target.value)}
                    placeholder="Kosongkan jika tidak ada"
                    className={inputBaseClass}
                  />
                </div>
              </div>

              {/* Pilih Lapangan (Checkbox tanpa icon checkbox, 2 atau 3 kolom per baris) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Pilih Lapangan ({orderedSelectedCourts.length}/
                    {courtOptions.length})
                  </label>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Sesuai pengaturan venue
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {courtOptions.map((court) => {
                    const checked = selectedCourts.includes(court);
                    return (
                      <label
                        key={court}
                        className={`flex items-center justify-center text-center px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer select-none ${
                          checked
                            ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold'
                            : 'bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCourt(court)}
                          className="sr-only"
                        />
                        <span className="truncate">{court}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Jam Main (Support multi-lapangan gesture swipe + Samakan Jam) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Jam Main
                    {activeCourt ? (
                      <span className="text-[var(--spil-accent-text)] font-semibold">
                        {' '}
                        · {activeCourt}
                      </span>
                    ) : null}
                  </label>
                  <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                    {String(venueSettings.openHour).padStart(2, '0')}:00 –{' '}
                    {String(venueSettings.closeHour).padStart(2, '0')}:00
                  </span>
                </div>

                {/* Multi-court Controls: Samakan Jam + Keterangan Lapangan Aktif + Gesture Hint */}
                <AnimatePresence initial={false}>
                  {orderedSelectedCourts.length >= 2 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="p-3 rounded-2xl bg-slate-900/[0.08] dark:bg-slate-950/40 border border-slate-900/10 dark:border-white/10 space-y-2.5 mb-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[11px] text-slate-600 dark:text-slate-300">
                            Sedang memilih jam:{' '}
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {activeCourt}
                            </span>{' '}
                            <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                              ({activeCourtIndex + 1}/
                              {orderedSelectedCourts.length})
                            </span>
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={syncHours}
                            onClick={handleToggleSyncHours}
                            className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              syncHours
                                ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)]'
                                : 'bg-slate-900/[0.12] dark:bg-slate-950/60 border-slate-900/12 dark:border-white/14 text-slate-600 dark:text-slate-300 hover:border-[var(--spil-accent)]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-6 h-3.5 rounded-full p-0.5 flex items-center transition-colors ${
                                syncHours
                                  ? 'bg-[var(--spil-accent)] justify-end'
                                  : 'bg-slate-400/50 dark:bg-slate-600 justify-start'
                              }`}
                            >
                              <span className="w-2.5 h-2.5 rounded-full bg-white shadow-sm" />
                            </span>
                            <span>
                              Samakan Jam ({orderedSelectedCourts[0]})
                            </span>
                          </button>
                        </div>

                        {/* Interactive Court Stepper & Pills */}
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              goToCourtIndex(activeCourtIndex - 1)
                            }
                            disabled={activeCourtIndex <= 0}
                            aria-label="Lapangan sebelumnya"
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
                          >
                            <IoChevronBackOutline className="w-3.5 h-3.5" />
                          </button>

                          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto py-0.5">
                            {orderedSelectedCourts.map((court, idx) => {
                              const isCurrent = idx === activeCourtIndex;
                              const count = (
                                syncHours
                                  ? courtSlotsMap[orderedSelectedCourts[0]] ??
                                    []
                                  : courtSlotsMap[court] ?? []
                              ).length;
                              return (
                                <button
                                  key={court}
                                  type="button"
                                  onClick={() => goToCourtIndex(idx)}
                                  className={`relative px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                    isCurrent
                                      ? 'text-[var(--spil-accent-fg)] font-semibold'
                                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-900/[0.08] dark:bg-white/5'
                                  }`}
                                >
                                  {isCurrent && (
                                    <motion.span
                                      layoutId="modal-active-court-pill"
                                      transition={{
                                        type: 'spring',
                                        stiffness: 420,
                                        damping: 32,
                                      }}
                                      className="absolute inset-0 rounded-lg bg-[var(--spil-accent)]"
                                    />
                                  )}
                                  <span className="relative z-10">
                                    {court}
                                    {count > 0 ? ` (${count})` : ''}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              goToCourtIndex(activeCourtIndex + 1)
                            }
                            disabled={
                              activeCourtIndex >=
                              orderedSelectedCourts.length - 1
                            }
                            aria-label="Lapangan berikutnya"
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
                          >
                            <IoChevronForwardOutline className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <IoSwapHorizontalOutline className="w-3.5 h-3.5 text-[var(--spil-accent-text)]" />
                            Geser area jam ke kiri/kanan untuk atur lapangan lain
                          </span>
                          {syncHours && activeCourtIndex > 0 && (
                            <span className="text-[var(--spil-accent-text)] font-medium">
                              Mengikuti {orderedSelectedCourts[0]}
                            </span>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Jam Main Viewport (Single grid for 0/1 court, Swipeable Carousel for 2+ courts) */}
                {orderedSelectedCourts.length <= 1 ? (
                  renderSlotGrid(
                    activeCourt,
                    0,
                    activeCourt
                      ? occupiedSlotsByCourt[activeCourt] ?? new Map()
                      : new Map(),
                    activeCourt
                      ? courtSlotsMap[activeCourt] ?? []
                      : unassignedSlots
                  )
                ) : (
                  <div
                    ref={jamViewportRef}
                    className="relative w-full overflow-hidden touch-pan-y"
                  >
                    <motion.div
                      style={{ x: jamCarouselX }}
                      onPanStart={handleJamPanStart}
                      onPan={handleJamPan}
                      onPanEnd={handleJamPanEnd}
                      className="flex items-start cursor-grab active:cursor-grabbing"
                    >
                      {orderedSelectedCourts.map((court, idx) => {
                        const courtOccupied =
                          syncHours && idx === 0
                            ? syncedUnionOccupied
                            : occupiedSlotsByCourt[court] ?? new Map();
                        const displaySlots = syncHours
                          ? courtSlotsMap[orderedSelectedCourts[0]] ?? []
                          : courtSlotsMap[court] ?? [];

                        return (
                          <div
                            key={court}
                            style={
                              jamPanelWidth > 0
                                ? { width: jamPanelWidth }
                                : undefined
                            }
                            className="w-full shrink-0"
                          >
                            {renderSlotGrid(
                              court,
                              idx,
                              courtOccupied,
                              displaySlots
                            )}
                          </div>
                        );
                      })}
                    </motion.div>
                  </div>
                )}
              </div>

              {/* Bagian Pembayaran */}
              <AnimatePresence mode="wait" initial={false}>
                {scheduleType !== 'internal' ? (
                  <motion.div
                    key="payment-section"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="p-4 rounded-2xl bg-slate-900/[0.08] dark:bg-slate-950/40 border border-slate-900/10 dark:border-white/10 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        Pembayaran
                      </h3>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Tgl bayar kosong = otomatis tgl input
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Metode Pembayaran
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {paymentOptions.map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setPaymentMethod(m)}
                              className={`flex-1 min-w-fit py-2.5 px-3.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                                paymentMethod === m
                                  ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold'
                                  : 'bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border-slate-900/10 dark:border-white/12 text-slate-600 dark:text-slate-300 hover:border-[var(--spil-accent)]'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Tanggal Pembayaran
                        </label>
                        <GlassDatePicker
                          value={paymentDate}
                          onChange={setPaymentDate}
                          allowEmpty
                          placeholder="Otomatis saat disimpan"
                          ariaLabel="Pilih tanggal pembayaran"
                          align="right"
                        />
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="internal-info"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="px-4 py-3 rounded-2xl bg-slate-900/[0.08] dark:bg-slate-950/40 border border-slate-900/10 dark:border-white/10 text-xs text-slate-600 dark:text-slate-400"
                  >
                    Jadwal kategori{' '}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Internal
                    </span>{' '}
                    tidak memerlukan rincian pembayaran.
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Catatan Opsional */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Catatan tambahan jadwal..."
                  className={`${inputBaseClass} resize-none`}
                />
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-900/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--spil-accent)] hover:opacity-95 text-[var(--spil-accent-fg)] transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <IoCheckmarkOutline className="w-4 h-4" />
                  {editingBooking ? 'Simpan Perubahan' : 'Simpan Jadwal'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
