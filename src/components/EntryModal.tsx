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
  DiscountScope,
  DiscountType,
  ScheduleBooking,
  ScheduleSlotContext,
  ScheduleType,
  VenueDiscountPreset,
  VenueSettings,
} from '../types/spil';
import {
  buildVenueCourtNames,
  calculateCourtDatePrice,
  computeNetHourlyRate,
  formatRupiah,
  formatTanggalPendek,
  generateOperationalTimeSlots,
  getBookingActiveSlotsForDateCourt,
  getIndonesianWeekday,
  getLocalIsoDate,
  getLocalIsoMonth,
  getOccupiedTimeSlots,
  getSlotHoursFraction,
  isHolidayDate,
  resolveSlotHourlyRate,
} from '../utils/format';
import { GlassDatePicker, GlassMultiDatePicker } from './GlassDatePicker';
import { GlassDaysDropdown } from './GlassDaysDropdown';
import { GlassMonthPicker } from './GlassMonthPicker';

export interface BookingPrefill {
  playDate: string;
  court: string;
  timeSlot: string;
}

export interface RescheduleBookingPayload {
  originalBookingId: string;
  sourceDate: string;
  sourceCourt: string;
  sourceSlots: string[];
  targetDate: string;
  targetCourt: string;
  targetSlots: string[];
  notes: string;
}

interface EntryModalProps {
  isOpen: boolean;
  editingBooking: ScheduleBooking | null;
  editSlotContext?: ScheduleSlotContext | null;
  prefill?: BookingPrefill | null;
  bookings: ScheduleBooking[];
  venueSettings: VenueSettings;
  onClose: () => void;
  onSaveBooking: (
    data: Omit<ScheduleBooking, 'id' | 'createdAt'>,
    existingId?: string,
    multiplePlayDates?: string[],
    amountsByDate?: Record<string, number>
  ) => void;
  onRescheduleBooking?: (payload: RescheduleBookingPayload) => void;
}

const SCHEDULE_TABS: { id: ScheduleType; label: string }[] = [
  { id: 'regular', label: 'Regular' },
  { id: 'membership', label: 'Membership' },
  { id: 'free', label: 'Free Book' },
  { id: 'internal', label: 'Internal' },
];

export const EntryModal: React.FC<EntryModalProps> = ({
  isOpen,
  editingBooking,
  editSlotContext,
  prefill,
  bookings,
  venueSettings,
  onClose,
  onSaveBooking,
  onRescheduleBooking,
}) => {
  const [scheduleType, setScheduleType] = useState<ScheduleType>('regular');
  const [playDate, setPlayDate] = useState<string>(getLocalIsoDate());
  const [playDates, setPlayDates] = useState<string[]>(() => [
    getLocalIsoDate(),
  ]);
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
  const [hasDiscount, setHasDiscount] = useState<boolean>(false);
  const [discountType, setDiscountType] = useState<DiscountType>('nominal');
  const [discountValue, setDiscountValue] = useState<string>('');
  const [discountScope, setDiscountScope] = useState<DiscountScope>('total');
  const [useDiscountNote, setUseDiscountNote] = useState<boolean>(false);
  const [discountNote, setDiscountNote] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [editMode, setEditMode] = useState<'reschedule_partial' | 'edit_full'>(
    'edit_full'
  );
  const [rescheduleSourceSlots, setRescheduleSourceSlots] = useState<string[]>(
    []
  );
  const [rescheduleTargetDate, setRescheduleTargetDate] = useState<string>(
    getLocalIsoDate()
  );
  const [rescheduleTargetCourt, setRescheduleTargetCourt] =
    useState<string>('');
  const [rescheduleTargetSlots, setRescheduleTargetSlots] = useState<string[]>(
    []
  );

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
      setPlayDates(editingBooking.playDate ? [editingBooking.playDate] : []);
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

      const hasExistingDiscount = Boolean(
        editingBooking.discountValue && editingBooking.discountValue > 0
      );
      const existingDiscType: DiscountType =
        editingBooking.discountType === 'percent' ? 'percent' : 'nominal';
      const existingDiscScope: DiscountScope =
        editingBooking.discountScope ??
        (editingBooking.scheduleType === 'membership' ? 'per_hour' : 'total');
      setHasDiscount(hasExistingDiscount);
      setDiscountType(existingDiscType);
      setDiscountScope(existingDiscScope);
      setDiscountValue(
        hasExistingDiscount && editingBooking.discountValue
          ? existingDiscType === 'nominal'
            ? new Intl.NumberFormat('id-ID').format(editingBooking.discountValue)
            : String(editingBooking.discountValue)
          : ''
      );
      const existingDiscNote = editingBooking.discountNote?.trim() ?? '';
      setUseDiscountNote(Boolean(existingDiscNote));
      setDiscountNote(existingDiscNote);

      setNotes(editingBooking.notes);

      const contextDate = editSlotContext?.date || editingBooking.playDate;
      const contextCourt =
        editSlotContext?.court || editingBooking.courts[0] || '';
      const activeSlotsOnContextCourt = contextCourt
        ? getBookingActiveSlotsForDateCourt(
            editingBooking,
            contextDate,
            contextCourt
          )
        : [];
      const totalSlotsInBooking = editingBooking.courts.reduce(
        (sum, c) =>
          sum +
          getBookingActiveSlotsForDateCourt(editingBooking, contextDate, c)
            .length,
        0
      );
      const shouldUsePartial = Boolean(
        editSlotContext &&
          onRescheduleBooking &&
          (editingBooking.scheduleType === 'membership' ||
            totalSlotsInBooking > 1 ||
            editingBooking.courts.length > 1)
      );

      setEditMode(shouldUsePartial ? 'reschedule_partial' : 'edit_full');
      const defaultSourceSlot =
        editSlotContext?.timeSlot &&
        activeSlotsOnContextCourt.includes(editSlotContext.timeSlot)
          ? [editSlotContext.timeSlot]
          : activeSlotsOnContextCourt.slice(0, 1);
      setRescheduleSourceSlots(defaultSourceSlot);
      setRescheduleTargetDate(contextDate);
      setRescheduleTargetCourt(contextCourt);
      setRescheduleTargetSlots([]);
    } else if (prefill) {
      const prefillDate = prefill.playDate || getLocalIsoDate();
      setEditMode('edit_full');
      setRescheduleSourceSlots([]);
      setRescheduleTargetDate(prefillDate);
      setRescheduleTargetCourt(prefill.court || '');
      setRescheduleTargetSlots([]);
      setScheduleType('regular');
      setPlayDate(prefillDate);
      setPlayDates([prefillDate]);
      setMembershipMonth(
        prefillDate.slice(0, 7) ||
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
      setHasDiscount(false);
      setDiscountType('nominal');
      setDiscountScope('total');
      setDiscountValue('');
      setUseDiscountNote(false);
      setDiscountNote('');
      setNotes('');
    } else {
      const todayIso = getLocalIsoDate();
      setEditMode('edit_full');
      setRescheduleSourceSlots([]);
      setRescheduleTargetDate(todayIso);
      setRescheduleTargetCourt('');
      setRescheduleTargetSlots([]);
      setScheduleType('regular');
      setPlayDate(todayIso);
      setPlayDates([todayIso]);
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
      setHasDiscount(false);
      setDiscountType('nominal');
      setDiscountScope('total');
      setDiscountValue('');
      setUseDiscountNote(false);
      setDiscountNote('');
      setNotes('');
    }
  }, [
    isOpen,
    editingBooking,
    editSlotContext,
    onRescheduleBooking,
    prefill,
    paymentOptions,
    jamCarouselX,
  ]);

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

  const isMultiDateMode = scheduleType !== 'membership' && !editingBooking;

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
        playDates: isMultiDateMode ? playDates : undefined,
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
    playDates,
    isMultiDateMode,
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

  const sourceContextSlots = useMemo(() => {
    if (!editingBooking || !editSlotContext) return [];
    const active = getBookingActiveSlotsForDateCourt(
      editingBooking,
      editSlotContext.date,
      editSlotContext.court
    );
    return timeSlotOptions.filter((s) => active.includes(s));
  }, [editingBooking, editSlotContext, timeSlotOptions]);

  const canPartialReschedule = useMemo(() => {
    if (!editingBooking || !editSlotContext || !onRescheduleBooking) {
      return false;
    }
    const totalActiveSlots = editingBooking.courts.reduce(
      (sum, c) =>
        sum +
        getBookingActiveSlotsForDateCourt(
          editingBooking,
          editSlotContext.date,
          c
        ).length,
      0
    );
    return (
      editingBooking.scheduleType === 'membership' ||
      totalActiveSlots > 1 ||
      editingBooking.courts.length > 1
    );
  }, [editingBooking, editSlotContext, onRescheduleBooking]);

  const rescheduleTargetOccupied = useMemo(() => {
    if (!isOpen || !editingBooking || editMode !== 'reschedule_partial') {
      return new Map<string, string>();
    }
    return getOccupiedTimeSlots({
      bookings,
      timeSlots: timeSlotOptions,
      selectedCourts: rescheduleTargetCourt ? [rescheduleTargetCourt] : [],
      scheduleType: 'regular',
      playDate: rescheduleTargetDate,
      membershipMonth: '',
      membershipDays: [],
      ignoreSlotTarget: editSlotContext
        ? {
            bookingId: editingBooking.id,
            date: editSlotContext.date,
            court: editSlotContext.court,
            slots: rescheduleSourceSlots,
          }
        : undefined,
    });
  }, [
    isOpen,
    editingBooking,
    editMode,
    bookings,
    timeSlotOptions,
    rescheduleTargetCourt,
    rescheduleTargetDate,
    editSlotContext,
    rescheduleSourceSlots,
  ]);

  useEffect(() => {
    if (editMode !== 'reschedule_partial') return;
    setRescheduleTargetSlots((prev) => {
      const filtered = prev.filter((s) => !rescheduleTargetOccupied.has(s));
      return filtered.length !== prev.length ? filtered : prev;
    });
  }, [editMode, rescheduleTargetOccupied]);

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

  const pricingSummary = useMemo(() => {
    const baseRate = venueSettings.hourlyRate || 0;
    const hasAnyRule = (venueSettings.priceRules ?? []).some(
      (r) => r.enabled && r.hourlyRate > 0
    );
    const hasAnyRate = baseRate > 0 || hasAnyRule;
    const isNoCharge = scheduleType === 'internal' || scheduleType === 'free';

    const activeCourtSlots: Record<string, string[]> = {};
    let hoursPerSession = 0;

    orderedSelectedCourts.forEach((c, idx) => {
      const sourceSlots =
        syncHours && idx > 0
          ? courtSlotsMap[orderedSelectedCourts[0]] ?? []
          : courtSlotsMap[c] ?? [];
      const occupied = occupiedSlotsByCourt[c];
      const validSlots = sourceSlots.filter((s) => !occupied?.has(s));
      activeCourtSlots[c] = validSlots;
      for (const s of validSlots) {
        hoursPerSession += getSlotHoursFraction(s);
      }
    });
    hoursPerSession = Math.round(hoursPerSession * 100) / 100;

    if (isNoCharge) {
      const dateCount =
        isMultiDateMode && playDates.length > 0 ? playDates.length : 1;
      return {
        hasAnyRate: false,
        hourlyRate: 0,
        minBaseRate: 0,
        maxBaseRate: 0,
        hoursPerSession,
        sessionDays: 1,
        totalHours: hoursPerSession,
        grossPerSession: 0,
        netHourlyRate: 0,
        discountAmountPerSession: 0,
        perSessionAmount: 0,
        dateCount,
        multiDateGrandTotal: 0,
        activeScope: discountScope,
        amountsByDate: {} as Record<string, number>,
        perDateBreakdown: [] as {
          iso: string;
          isHoliday: boolean;
          grossAmount: number;
          netAmount: number;
          appliedRules: string[];
        }[],
        appliedRules: [] as string[],
        hasVariableDateRates: false,
        hasHolidaySelected: false,
      };
    }

    const rawDisc = hasDiscount
      ? Number(discountValue.replace(/[^\d]/g, '')) || 0
      : 0;
    const clampedDisc =
      discountType === 'percent' ? Math.min(100, rawDisc) : rawDisc;
    const activeScope: DiscountScope =
      scheduleType === 'membership' ? 'per_hour' : discountScope;
    const discValToApply = hasDiscount && clampedDisc > 0 ? clampedDisc : 0;

    // Collect effective slot hourly rates across selected dates/courts/slots
    const inspectedDates =
      scheduleType === 'membership'
        ? (() => {
            const list: string[] = [];
            if (membershipMonth && membershipDays.length > 0) {
              const [yStr, mStr] = membershipMonth.split('-');
              const y = Number(yStr);
              const m = Number(mStr);
              if (!Number.isNaN(y) && !Number.isNaN(m) && m >= 1 && m <= 12) {
                const dim = new Date(y, m, 0).getDate();
                for (let d = 1; d <= dim; d++) {
                  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                  if (membershipDays.includes(getIndonesianWeekday(iso))) {
                    list.push(iso);
                  }
                }
              }
            }
            return list;
          })()
        : isMultiDateMode && playDates.length > 0
          ? playDates
          : playDate
            ? [playDate]
            : [getLocalIsoDate()];

    const slotRatesObserved: number[] = [];
    const appliedRulesUnion = new Set<string>();
    const hasHolidaySelected = inspectedDates.some((iso) =>
      isHolidayDate(iso, venueSettings)
    );

    const rateInspectionDates =
      inspectedDates.length > 0 ? inspectedDates : [playDate || getLocalIsoDate()];
    for (const iso of rateInspectionDates) {
      for (const court of orderedSelectedCourts) {
        for (const slot of activeCourtSlots[court] ?? []) {
          const { rate, rule } = resolveSlotHourlyRate(
            venueSettings,
            iso,
            court,
            slot
          );
          slotRatesObserved.push(rate);
          if (rule?.label) appliedRulesUnion.add(rule.label);
        }
      }
    }

    const minBaseRate =
      slotRatesObserved.length > 0 ? Math.min(...slotRatesObserved) : baseRate;
    const maxBaseRate =
      slotRatesObserved.length > 0 ? Math.max(...slotRatesObserved) : baseRate;
    const netHourlyRate =
      activeScope === 'per_hour' && discValToApply > 0
        ? computeNetHourlyRate(minBaseRate, discountType, discValToApply)
        : minBaseRate;

    if (scheduleType === 'membership') {
      const sessionDays = inspectedDates.length;
      let grossPerSession = 0;
      let perSessionAmount = 0;
      let totalHours = 0;

      for (const iso of inspectedDates) {
        const res = calculateCourtDatePrice({
          venue: venueSettings,
          isoDate: iso,
          courts: orderedSelectedCourts,
          activeCourtSlots,
          scheduleType: 'membership',
          discountType,
          discountValue: discValToApply,
          discountScope: 'per_hour',
        });
        grossPerSession += res.grossAmount;
        perSessionAmount += res.netAmount;
        totalHours += res.totalHours;
        res.appliedRules.forEach((lbl) => appliedRulesUnion.add(lbl));
      }

      totalHours = Math.round(totalHours * 100) / 100;
      const discountAmountPerSession = Math.max(
        0,
        grossPerSession - perSessionAmount
      );

      return {
        hasAnyRate,
        hourlyRate: minBaseRate,
        minBaseRate,
        maxBaseRate,
        hoursPerSession,
        sessionDays,
        totalHours,
        grossPerSession,
        netHourlyRate,
        discountAmountPerSession,
        perSessionAmount,
        dateCount: 1,
        multiDateGrandTotal: perSessionAmount,
        activeScope: 'per_hour' as DiscountScope,
        amountsByDate: {} as Record<string, number>,
        perDateBreakdown: [] as {
          iso: string;
          isHoliday: boolean;
          grossAmount: number;
          netAmount: number;
          appliedRules: string[];
        }[],
        appliedRules: Array.from(appliedRulesUnion),
        hasVariableDateRates: false,
        hasHolidaySelected,
      };
    }

    // Regular (single or multi-date)
    const amountsByDate: Record<string, number> = {};
    const perDateBreakdown: {
      iso: string;
      isHoliday: boolean;
      grossAmount: number;
      netAmount: number;
      appliedRules: string[];
    }[] = [];

    for (const iso of inspectedDates) {
      const res = calculateCourtDatePrice({
        venue: venueSettings,
        isoDate: iso,
        courts: orderedSelectedCourts,
        activeCourtSlots,
        scheduleType: 'regular',
        discountType,
        discountValue: discValToApply,
        discountScope: activeScope,
      });
      amountsByDate[iso] = res.netAmount;
      perDateBreakdown.push({
        iso,
        isHoliday: isHolidayDate(iso, venueSettings),
        grossAmount: res.grossAmount,
        netAmount: res.netAmount,
        appliedRules: res.appliedRules,
      });
      res.appliedRules.forEach((lbl) => appliedRulesUnion.add(lbl));
    }

    const grossPerSession = perDateBreakdown[0]?.grossAmount ?? 0;
    const perSessionAmount = perDateBreakdown[0]?.netAmount ?? 0;
    const discountAmountPerSession = Math.max(
      0,
      grossPerSession - perSessionAmount
    );
    const multiDateGrandTotal = perDateBreakdown.reduce(
      (sum, item) => sum + item.netAmount,
      0
    );
    const hasVariableDateRates =
      perDateBreakdown.length > 1 &&
      new Set(perDateBreakdown.map((d) => d.netAmount)).size > 1;

    return {
      hasAnyRate,
      hourlyRate: minBaseRate,
      minBaseRate,
      maxBaseRate,
      hoursPerSession,
      sessionDays: 1,
      totalHours: hoursPerSession,
      grossPerSession,
      netHourlyRate,
      discountAmountPerSession,
      perSessionAmount,
      dateCount: perDateBreakdown.length || 1,
      multiDateGrandTotal,
      activeScope,
      amountsByDate,
      perDateBreakdown,
      appliedRules: Array.from(appliedRulesUnion),
      hasVariableDateRates,
      hasHolidaySelected,
    };
  }, [
    venueSettings,
    orderedSelectedCourts,
    syncHours,
    courtSlotsMap,
    occupiedSlotsByCourt,
    scheduleType,
    membershipMonth,
    membershipDays,
    hasDiscount,
    discountValue,
    discountType,
    discountScope,
    isMultiDateMode,
    playDates,
    playDate,
  ]);

  const applyDiscountPreset = (preset: VenueDiscountPreset) => {
    setError('');
    setHasDiscount(true);
    setDiscountType(preset.type);
    setDiscountValue(
      preset.type === 'nominal'
        ? new Intl.NumberFormat('id-ID').format(preset.value)
        : String(Math.min(100, preset.value))
    );
    if (preset.note?.trim()) {
      setUseDiscountNote(true);
      setDiscountNote(preset.note.trim());
    } else {
      setUseDiscountNote(false);
      setDiscountNote('');
    }
  };

  const applyDefaultMembershipDiscount = () => {
    setError('');
    setDiscountScope('per_hour');
    if (venueSettings.membershipDiscountValue > 0) {
      setHasDiscount(true);
      setDiscountType(venueSettings.membershipDiscountType);
      setDiscountValue(
        venueSettings.membershipDiscountType === 'nominal'
          ? new Intl.NumberFormat('id-ID').format(
              venueSettings.membershipDiscountValue
            )
          : String(Math.min(100, venueSettings.membershipDiscountValue))
      );
      setUseDiscountNote(false);
      setDiscountNote('');
    }
  };

  const handleSwitchScheduleType = (nextType: ScheduleType) => {
    setError('');
    if (nextType === scheduleType) return;
    setScheduleType(nextType);

    if (!editingBooking) {
      if (nextType === 'membership') {
        setDiscountScope('per_hour');
        if (venueSettings.membershipDiscountValue > 0) {
          setHasDiscount(true);
          setDiscountType(venueSettings.membershipDiscountType);
          setDiscountValue(
            venueSettings.membershipDiscountType === 'nominal'
              ? new Intl.NumberFormat('id-ID').format(
                  venueSettings.membershipDiscountValue
                )
              : String(Math.min(100, venueSettings.membershipDiscountValue))
          );
          setUseDiscountNote(false);
          setDiscountNote('');
        } else {
          setHasDiscount(false);
          setDiscountValue('');
          setUseDiscountNote(false);
          setDiscountNote('');
        }
      } else {
        setDiscountScope('total');
        setHasDiscount(false);
        setDiscountType('nominal');
        setDiscountValue('');
        setUseDiscountNote(false);
        setDiscountNote('');
      }
    } else if (nextType === 'membership') {
      setDiscountScope('per_hour');
    } else if (nextType === 'free' || nextType === 'internal') {
      setHasDiscount(false);
      setDiscountValue('');
      setUseDiscountNote(false);
      setDiscountNote('');
    }
  };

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
      playDates: isMultiDateMode ? playDates : undefined,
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

    if (
      editingBooking &&
      editSlotContext &&
      canPartialReschedule &&
      editMode === 'reschedule_partial' &&
      onRescheduleBooking
    ) {
      const orderedSource = timeSlotOptions.filter((s) =>
        rescheduleSourceSlots.includes(s)
      );
      if (orderedSource.length === 0) {
        setError('Pilih minimal 1 jam asal yang hendak di-reschedule.');
        return;
      }
      if (!rescheduleTargetDate) {
        setError('Tanggal main tujuan wajib dipilih.');
        return;
      }
      if (!rescheduleTargetCourt) {
        setError('Lapangan tujuan wajib dipilih.');
        return;
      }
      const validTargets = timeSlotOptions.filter(
        (s) =>
          rescheduleTargetSlots.includes(s) &&
          !rescheduleTargetOccupied.has(s)
      );
      if (validTargets.length === 0) {
        setError('Pilih minimal 1 jam pengganti yang tersedia.');
        return;
      }

      onRescheduleBooking({
        originalBookingId: editingBooking.id,
        sourceDate: editSlotContext.date,
        sourceCourt: editSlotContext.court,
        sourceSlots: orderedSource,
        targetDate: rescheduleTargetDate,
        targetCourt: rescheduleTargetCourt,
        targetSlots: validTargets,
        notes: notes.trim(),
      });
      onClose();
      return;
    }

    if (scheduleType === 'membership') {
      if (!membershipMonth) {
        setError('Bulan membership wajib dipilih.');
        return;
      }
      if (membershipDays.length === 0) {
        setError('Pilih minimal 1 hari untuk jadwal membership.');
        return;
      }
    } else if (isMultiDateMode) {
      if (playDates.length === 0) {
        setError('Pilih minimal 1 tanggal main.');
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

    const isNoChargeType =
      scheduleType === 'internal' || scheduleType === 'free';
    const inputTodayIso = getLocalIsoDate(0);
    const resolvedPaymentDate = isNoChargeType
      ? ''
      : paymentDate.trim() || inputTodayIso;
    const resolvedPaymentMethod =
      scheduleType === 'internal'
        ? '-'
        : scheduleType === 'free'
          ? 'Free Book'
          : paymentMethod;

    let resolvedDiscountType: DiscountType | undefined;
    let resolvedDiscountValue: number | undefined;
    let resolvedDiscountScope: DiscountScope | undefined;
    let resolvedDiscountNote: string | undefined;

    if (!isNoChargeType && hasDiscount) {
      const numericDiscount = Number(discountValue.replace(/[^\d]/g, ''));
      if (!numericDiscount || numericDiscount <= 0) {
        setError(
          discountType === 'percent'
            ? 'Masukkan persentase diskon yang valid (1 - 100%).'
            : 'Masukkan nominal diskon yang valid.'
        );
        return;
      }
      if (discountType === 'percent' && numericDiscount > 100) {
        setError('Persentase diskon maksimal 100%.');
        return;
      }
      if (useDiscountNote && !discountNote.trim()) {
        setError('Isi keterangan diskon atau pilih Tanpa Keterangan.');
        return;
      }
      resolvedDiscountType = discountType;
      resolvedDiscountValue = numericDiscount;
      resolvedDiscountScope =
        scheduleType === 'membership' ? 'per_hour' : discountScope;
      resolvedDiscountNote = useDiscountNote ? discountNote.trim() : undefined;
    }

    const resolvedAmount = isNoChargeType
      ? 0
      : pricingSummary.hasAnyRate
        ? pricingSummary.perSessionAmount
        : (editingBooking?.amount ?? 0);

    onSaveBooking(
      {
        scheduleType,
        playDate:
          scheduleType === 'membership'
            ? `${membershipMonth}-01`
            : isMultiDateMode
              ? playDates[0]
              : playDate,
        membershipMonth:
          scheduleType === 'membership' ? membershipMonth : undefined,
        membershipDays:
          scheduleType === 'membership' ? membershipDays : undefined,
        bookerName: bookerName.trim(),
        clubName: clubName.trim(), // Tetap '' jika kosong, di pelaporan tampil '-'
        courts: orderedSelectedCourts,
        timeSlots: unionTimeSlots,
        courtTimeSlots: finalCourtTimeSlots,
        paymentMethod: resolvedPaymentMethod,
        paymentDate: resolvedPaymentDate,
        discountType: resolvedDiscountType,
        discountValue: resolvedDiscountValue,
        discountScope: resolvedDiscountScope,
        discountNote: resolvedDiscountNote,
        amount: resolvedAmount,
        notes: notes.trim(),
      },
      editingBooking?.id,
      isMultiDateMode ? playDates : undefined,
      scheduleType === 'regular' && pricingSummary.hasAnyRate
        ? pricingSummary.amountsByDate
        : undefined
    );
    onClose();
  };

  const inputBaseClass =
    'w-full px-3.5 py-2.5 rounded-xl text-sm bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors';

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
                  ? 'bg-white/70 dark:bg-slate-950/30 border-slate-900/5 dark:border-white/5 text-slate-400 dark:text-slate-600 line-through opacity-50 cursor-not-allowed'
                  : checked
                    ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold cursor-pointer'
                    : 'bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)] cursor-pointer'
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
              {/* Mode Switcher when editing a multi-hour / multi-court / membership booking from Schedule */}
              {editingBooking && canPartialReschedule && editSlotContext && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/10 dark:border-white/10">
                    {(
                      [
                        { id: 'reschedule_partial', label: 'Reschedule Per Jam' },
                        { id: 'edit_full', label: 'Ubah Semua Jadwal' },
                      ] as const
                    ).map((opt) => {
                      const active = editMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setError('');
                            setEditMode(opt.id);
                          }}
                          className={`relative py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'text-[var(--spil-accent-fg)] font-semibold'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="modal-edit-mode-pill"
                              transition={{
                                type: 'spring',
                                stiffness: 420,
                                damping: 32,
                              }}
                              className="absolute inset-0 rounded-lg bg-[var(--spil-accent)] shadow-sm"
                            />
                          )}
                          <span className="relative z-10">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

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

              {editingBooking &&
              canPartialReschedule &&
              editSlotContext &&
              editMode === 'reschedule_partial' ? (
                <div className="space-y-5">
                  {/* Ringkasan Pemesanan Asal + Pilih Jam yang Dipindahkan (1 jam / 2 jam) */}
                  <div className="p-4 rounded-2xl bg-white/75 dark:bg-slate-950/45 border border-slate-900/10 dark:border-white/10 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        {editingBooking.clubName.trim() &&
                        editingBooking.clubName.trim() !== '-' ? (
                          <div>
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">
                              {editingBooking.clubName.trim()}
                            </div>
                            <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                              PIC: {editingBooking.bookerName}
                            </div>
                          </div>
                        ) : (
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {editingBooking.bookerName}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          Jadwal asal: {formatTanggalPendek(editSlotContext.date)} ·{' '}
                          {editSlotContext.court}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono-tabular font-semibold text-[var(--spil-accent-text)]">
                        {rescheduleSourceSlots.length} jam dipilih
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-2">
                        Pilih jam yang akan di-reschedule (bisa 1 jam atau lebih):
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {sourceContextSlots.map((slot) => {
                          const checked = rescheduleSourceSlots.includes(slot);
                          return (
                            <label
                              key={slot}
                              className={`flex items-center justify-center text-center px-2.5 py-2 rounded-xl border text-xs font-mono-tabular transition-colors cursor-pointer select-none whitespace-nowrap ${
                                checked
                                  ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold'
                                  : 'bg-white/85 dark:bg-slate-950/60 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  setError('');
                                  setRescheduleSourceSlots((prev) =>
                                    prev.includes(slot)
                                      ? prev.filter((s) => s !== slot)
                                      : timeSlotOptions.filter(
                                          (opt) =>
                                            opt === slot || prev.includes(opt)
                                        )
                                  );
                                }}
                                className="sr-only"
                              />
                              <span>{slot}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Tanggal Main Tujuan */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Tanggal Pengganti
                    </label>
                    <GlassDatePicker
                      value={rescheduleTargetDate}
                      onChange={setRescheduleTargetDate}
                      ariaLabel="Pilih tanggal pengganti"
                      align="left"
                    />
                  </div>

                  {/* Lapangan Tujuan */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Lapangan Tujuan
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {courtOptions.map((court) => {
                        const active = rescheduleTargetCourt === court;
                        return (
                          <button
                            key={court}
                            type="button"
                            onClick={() => {
                              setError('');
                              setRescheduleTargetCourt(court);
                            }}
                            className={`px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer truncate ${
                              active
                                ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold'
                                : 'bg-white/90 dark:bg-slate-950/60 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)]'
                            }`}
                          >
                            {court}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Jam Pengganti */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Jam Pengganti ({rescheduleTargetCourt})
                      </label>
                      <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                        Terpilih: {rescheduleTargetSlots.length} jam (asal:{' '}
                        {rescheduleSourceSlots.length} jam)
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {timeSlotOptions.map((slot) => {
                        const conflictReason =
                          rescheduleTargetOccupied.get(slot);
                        const isDisabled = Boolean(conflictReason);
                        const checked =
                          !isDisabled && rescheduleTargetSlots.includes(slot);
                        return (
                          <label
                            key={slot}
                            title={conflictReason}
                            aria-disabled={isDisabled}
                            className={`min-h-[44px] flex items-center justify-center text-center px-2.5 py-2.5 rounded-xl border text-xs font-mono-tabular transition-colors select-none whitespace-nowrap ${
                              isDisabled
                                ? 'bg-white/70 dark:bg-slate-950/30 border-slate-900/5 dark:border-white/5 text-slate-400 dark:text-slate-600 line-through opacity-50 cursor-not-allowed'
                                : checked
                                  ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold cursor-pointer'
                                  : 'bg-white/90 dark:bg-slate-950/60 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)] cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isDisabled}
                              onChange={() => {
                                setError('');
                                setRescheduleTargetSlots((prev) =>
                                  prev.includes(slot)
                                    ? prev.filter((s) => s !== slot)
                                    : timeSlotOptions.filter(
                                        (opt) =>
                                          opt === slot || prev.includes(opt)
                                      )
                                );
                              }}
                              className="sr-only"
                            />
                            <span>{slot}</span>
                          </label>
                        );
                      })}
                    </div>
                    {rescheduleTargetOccupied.size > 0 && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                        Jam yang dicoret sudah terisi pada {rescheduleTargetCourt}.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <>
              {/* 4-Tab Switcher: Regular | Membership | Free Book | Internal */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/10 dark:border-white/10">
                {SCHEDULE_TABS.map((tab) => {
                  const active = scheduleType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSwitchScheduleType(tab.id)}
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

              {/* Tanggal Main (Regular/Free Book/Internal) vs Bulan + Hari Dropdown (Membership) */}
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
                ) : isMultiDateMode ? (
                  <motion.div
                    key="multi-date-row"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Tanggal Main
                      </label>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Bisa pilih beberapa tanggal sekaligus
                      </span>
                    </div>
                    <GlassMultiDatePicker
                      values={playDates}
                      onChange={(nextDates) => {
                        setPlayDates(nextDates);
                        if (nextDates[0]) {
                          setPlayDate(nextDates[0]);
                        }
                      }}
                      ariaLabel="Pilih satu atau beberapa tanggal main"
                      align="left"
                    />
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
                      onChange={(nextDate) => {
                        setPlayDate(nextDate);
                        setPlayDates(nextDate ? [nextDate] : []);
                      }}
                      ariaLabel="Pilih tanggal main"
                      align="left"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Nama Klub (Utama jika diisi) & Nama Pemesan / PIC */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Nama Klub{' '}
                      <span className="text-slate-500 dark:text-slate-400 font-normal">
                        (Opsional · Utama jika diisi)
                      </span>
                    </label>
                    <input
                      type="text"
                      value={clubName}
                      onChange={(e) => setClubName(e.target.value)}
                      placeholder="Contoh: PB Victory Badminton"
                      className={inputBaseClass}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      {clubName.trim() ? 'Nama PIC Klub / Pemesan' : 'Nama Pemesan'}
                    </label>
                    <input
                      type="text"
                      value={bookerName}
                      onChange={(e) => setBookerName(e.target.value)}
                      placeholder={
                        clubName.trim()
                          ? 'Contoh: Raka Pratama (PIC)'
                          : 'Contoh: Raka Pratama'
                      }
                      className={inputBaseClass}
                    />
                  </div>
                </div>
                {clubName.trim() && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Nama Klub ditampilkan utama pada jadwal &amp; daftar pemesanan, dengan Nama PIC di bawahnya.
                  </p>
                )}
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
                            : 'bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)]'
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
                      <div className="p-3 rounded-2xl bg-white/75 dark:bg-slate-950/40 border border-slate-900/10 dark:border-white/10 space-y-2.5 mb-1">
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
                                : 'bg-white/85 dark:bg-slate-950/60 border-slate-900/12 dark:border-white/14 text-slate-600 dark:text-slate-300 hover:border-[var(--spil-accent)]'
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
                                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white/75 dark:bg-white/5'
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

              {/* Bagian Pembayaran / Free Book / Internal */}
              <AnimatePresence mode="wait" initial={false}>
                {scheduleType === 'regular' || scheduleType === 'membership' ? (
                  <motion.div
                    key="payment-section"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="p-4 rounded-2xl bg-white/75 dark:bg-slate-950/40 border border-slate-900/10 dark:border-white/10 space-y-4"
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
                                  : 'bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border-slate-900/10 dark:border-white/12 text-slate-600 dark:text-slate-300 hover:border-[var(--spil-accent)]'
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

                    {/* Bagian Diskon */}
                    <div className="pt-3.5 border-t border-slate-900/10 dark:border-white/10 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            Diskon
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {scheduleType === 'membership'
                              ? 'Potongan langsung memangkas harga sewa per jam untuk jadwal Membership'
                              : 'Potongan harga umum, per jam, atau khusus pemesan tertentu'}
                          </p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={hasDiscount}
                          onClick={() => {
                            setError('');
                            setHasDiscount((prev) => !prev);
                          }}
                          className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            hasDiscount
                              ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)]'
                              : 'bg-white/85 dark:bg-slate-950/60 border-slate-900/12 dark:border-white/14 text-slate-600 dark:text-slate-300 hover:border-[var(--spil-accent)]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`w-6 h-3.5 rounded-full p-0.5 flex items-center transition-colors ${
                              hasDiscount
                                ? 'bg-[var(--spil-accent)] justify-end'
                                : 'bg-slate-400/50 dark:bg-slate-600 justify-start'
                            }`}
                          >
                            <span className="w-2.5 h-2.5 rounded-full bg-white shadow-sm" />
                          </span>
                          <span>{hasDiscount ? 'Aktif' : 'Tidak Ada'}</span>
                        </button>
                      </div>

                      <AnimatePresence initial={false}>
                        {hasDiscount && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{
                              duration: 0.18,
                              ease: [0.16, 1, 0.3, 1],
                            }}
                            className="overflow-hidden"
                          >
                            <div className="space-y-3 pt-1">
                              {/* Preset Diskon dari Pengaturan Venue */}
                              {(venueSettings.discountPresets.length > 0 ||
                                (scheduleType === 'membership' &&
                                  venueSettings.membershipDiscountValue > 0)) && (
                                <div className="space-y-1.5">
                                  <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                    Preset Diskon Venue
                                  </span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {scheduleType === 'membership' &&
                                      venueSettings.membershipDiscountValue >
                                        0 && (
                                        <button
                                          type="button"
                                          onClick={
                                            applyDefaultMembershipDiscount
                                          }
                                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-500/15 border border-amber-500/40 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer whitespace-nowrap"
                                        >
                                          Default Member ·{' '}
                                          {venueSettings.membershipDiscountType ===
                                          'percent'
                                            ? `${venueSettings.membershipDiscountValue}%`
                                            : formatRupiah(
                                                venueSettings.membershipDiscountValue
                                              )}
                                          /jam
                                        </button>
                                      )}
                                    {venueSettings.discountPresets.map(
                                      (preset) => {
                                        const valLabel =
                                          preset.type === 'percent'
                                            ? `${preset.value}%`
                                            : formatRupiah(preset.value);
                                        return (
                                          <button
                                            key={preset.id}
                                            type="button"
                                            onClick={() =>
                                              applyDiscountPreset(preset)
                                            }
                                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-white/80 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] hover:text-[var(--spil-accent-text)] transition-colors cursor-pointer whitespace-nowrap"
                                          >
                                            {preset.label} ({valLabel})
                                          </button>
                                        );
                                      }
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* Hitungan Diskon: Per Jam (Membership wajib, Regular opsional) */}
                              {scheduleType === 'membership' ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px]">
                                  <span className="font-medium text-amber-900 dark:text-amber-200">
                                    Hitungan Membership: Memangkas harga per jam
                                  </span>
                                  {pricingSummary.hourlyRate > 0 && (
                                    <span className="font-mono-tabular font-semibold text-amber-800 dark:text-amber-300">
                                      {formatRupiah(pricingSummary.hourlyRate)}{' '}
                                      →{' '}
                                      {formatRupiah(
                                        pricingSummary.netHourlyRate
                                      )}
                                      /jam
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                    Hitungan Diskon
                                  </span>
                                  <div className="inline-flex p-1 rounded-xl bg-white/90 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/10">
                                    {(
                                      [
                                        { id: 'total', label: 'Potong Total' },
                                        {
                                          id: 'per_hour',
                                          label: 'Potong / Jam',
                                        },
                                      ] as const
                                    ).map((opt) => {
                                      const active = discountScope === opt.id;
                                      return (
                                        <button
                                          key={opt.id}
                                          type="button"
                                          onClick={() =>
                                            setDiscountScope(opt.id)
                                          }
                                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                            active
                                              ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                          }`}
                                        >
                                          {opt.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                                    Besar Diskon
                                    {pricingSummary.activeScope === 'per_hour'
                                      ? ' (per Jam)'
                                      : ''}
                                  </label>
                                  <div className="flex items-center gap-2">
                                    <div className="inline-flex p-1 rounded-xl bg-white/90 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/10 shrink-0">
                                      {(['nominal', 'percent'] as const).map(
                                        (kind) => {
                                          const active = discountType === kind;
                                          return (
                                            <button
                                              key={kind}
                                              type="button"
                                              onClick={() => {
                                                setDiscountType(kind);
                                                setDiscountValue('');
                                              }}
                                              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                                active
                                                  ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)]'
                                                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                              }`}
                                            >
                                              {kind === 'nominal' ? 'Rp' : '%'}
                                            </button>
                                          );
                                        }
                                      )}
                                    </div>

                                    <div className="relative flex-1 min-w-0">
                                      {discountType === 'nominal' && (
                                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                          Rp
                                        </span>
                                      )}
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        value={discountValue}
                                        onChange={(e) => {
                                          const digits = e.target.value.replace(
                                            /[^\d]/g,
                                            ''
                                          );
                                          if (!digits) {
                                            setDiscountValue('');
                                            return;
                                          }
                                          const num = Number(digits);
                                          if (discountType === 'percent') {
                                            setDiscountValue(
                                              String(Math.min(100, num))
                                            );
                                          } else {
                                            setDiscountValue(
                                              new Intl.NumberFormat(
                                                'id-ID'
                                              ).format(num)
                                            );
                                          }
                                        }}
                                        placeholder={
                                          discountType === 'percent'
                                            ? 'Contoh: 10'
                                            : 'Contoh: 25.000'
                                        }
                                        className={`${inputBaseClass} font-mono-tabular ${
                                          discountType === 'nominal'
                                            ? 'pl-9 pr-3.5'
                                            : 'pl-3.5 pr-9'
                                        }`}
                                      />
                                      {discountType === 'percent' && (
                                        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                          %
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                                    Keterangan Diskon
                                  </label>
                                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/90 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/10">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setUseDiscountNote(false);
                                      }}
                                      className={`py-1.5 px-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                        !useDiscountNote
                                          ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                      }`}
                                    >
                                      Tanpa Keterangan
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setUseDiscountNote(true);
                                      }}
                                      className={`py-1.5 px-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                        useDiscountNote
                                          ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                      }`}
                                    >
                                      Pakai Keterangan
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {useDiscountNote ? (
                                <div>
                                  <input
                                    type="text"
                                    value={discountNote}
                                    onChange={(e) =>
                                      setDiscountNote(e.target.value)
                                    }
                                    placeholder="Contoh: Khusus member lama / Diskon kenalan"
                                    className={inputBaseClass}
                                  />
                                </div>
                              ) : (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Berlaku umum tanpa keterangan khusus pemesan.
                                </p>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Ringkasan Tarif & Total Otomatis */}
                    {pricingSummary.hasAnyRate && (
                      <div className="pt-3.5 border-t border-slate-900/10 dark:border-white/10">
                        <div className="px-3.5 py-3 rounded-xl bg-white/75 dark:bg-slate-950/55 border border-slate-900/10 dark:border-white/10 space-y-1.5 text-xs">
                          {(pricingSummary.appliedRules.length > 0 ||
                            pricingSummary.hasHolidaySelected) && (
                            <div className="flex flex-wrap items-center gap-1.5 pb-1">
                              {pricingSummary.hasHolidaySelected && (
                                <span className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                                  Tanggal Merah / Libur
                                </span>
                              )}
                              {pricingSummary.appliedRules.map((lbl) => (
                                <span
                                  key={lbl}
                                  className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-[var(--spil-accent-soft)] text-[var(--spil-accent-text)]"
                                >
                                  Tarif: {lbl}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                            <span>Tarif per jam</span>
                            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                              {pricingSummary.minBaseRate !==
                              pricingSummary.maxBaseRate ? (
                                `${formatRupiah(pricingSummary.minBaseRate)} – ${formatRupiah(pricingSummary.maxBaseRate)}/jam`
                              ) : pricingSummary.activeScope === 'per_hour' &&
                                pricingSummary.netHourlyRate <
                                  pricingSummary.hourlyRate ? (
                                <>
                                  <span className="line-through text-slate-400 dark:text-slate-500 mr-1.5 font-normal">
                                    {formatRupiah(pricingSummary.hourlyRate)}
                                  </span>
                                  <span className="text-emerald-700 dark:text-emerald-300">
                                    {formatRupiah(pricingSummary.netHourlyRate)}
                                    /jam
                                  </span>
                                </>
                              ) : (
                                `${formatRupiah(pricingSummary.hourlyRate)}/jam`
                              )}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                            <span>
                              {scheduleType === 'membership'
                                ? 'Total jam bulan ini'
                                : 'Durasi terhitung'}
                            </span>
                            <span className="font-mono-tabular text-slate-800 dark:text-slate-200">
                              {scheduleType === 'membership'
                                ? `${Number.isInteger(pricingSummary.hoursPerSession) ? pricingSummary.hoursPerSession : pricingSummary.hoursPerSession.toFixed(1).replace('.', ',')} jam × ${pricingSummary.sessionDays} hari = ${Number.isInteger(pricingSummary.totalHours) ? pricingSummary.totalHours : pricingSummary.totalHours.toFixed(1).replace('.', ',')} jam`
                                : `${Number.isInteger(pricingSummary.totalHours) ? pricingSummary.totalHours : pricingSummary.totalHours.toFixed(1).replace('.', ',')} jam`}
                            </span>
                          </div>

                          {pricingSummary.discountAmountPerSession > 0 && (
                            <div className="flex items-center justify-between gap-2 text-emerald-700 dark:text-emerald-300">
                              <span>
                                Total potongan
                                {pricingSummary.activeScope === 'per_hour'
                                  ? ' (harga per jam)'
                                  : ''}
                              </span>
                              <span className="font-mono-tabular font-semibold">
                                -{formatRupiah(pricingSummary.discountAmountPerSession)}
                              </span>
                            </div>
                          )}

                          <div className="pt-1.5 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {isMultiDateMode && pricingSummary.dateCount > 1
                                ? pricingSummary.hasVariableDateRates
                                  ? 'Tarif Tanggal Pertama'
                                  : 'Tarif per Tanggal'
                                : 'Estimasi Total'}
                            </span>
                            <span className="font-mono-tabular text-sm font-bold text-[var(--spil-accent-text)]">
                              {formatRupiah(pricingSummary.perSessionAmount)}
                            </span>
                          </div>

                          {isMultiDateMode &&
                            pricingSummary.dateCount > 1 &&
                            pricingSummary.hasVariableDateRates && (
                              <div className="pt-1.5 space-y-1 border-t border-slate-900/5 dark:border-white/5">
                                {pricingSummary.perDateBreakdown.map((item) => (
                                  <div
                                    key={item.iso}
                                    className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300"
                                  >
                                    <span>
                                      {formatTanggalPendek(item.iso)}
                                      {item.isHoliday ? ' (Libur)' : ''}
                                    </span>
                                    <span className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                                      {formatRupiah(item.netAmount)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                          {isMultiDateMode && pricingSummary.dateCount > 1 && (
                            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                              <span>
                                Total {pricingSummary.dateCount} tanggal terpilih
                              </span>
                              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                                {formatRupiah(pricingSummary.multiDateGrandTotal)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </motion.div>
                ) : scheduleType === 'free' ? (
                  <motion.div
                    key="free-book-info"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="px-4 py-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-900 dark:text-rose-200 space-y-1"
                  >
                    <div className="font-semibold">
                      Free Book (Jadwal Pengganti / Bonus Venue)
                    </div>
                    <p className="text-[11px] text-rose-800/85 dark:text-rose-200/80 leading-relaxed">
                      Digunakan untuk reschedule pengganti akibat kendala sistem, lapangan bocor, atau bonus gratis. Jadwal tetap tercatat di laporan tanpa nominal bayar &amp; durasi sewa, serta diberi warna penanda khusus.
                    </p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="internal-info"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="px-4 py-3 rounded-2xl bg-white/75 dark:bg-slate-950/40 border border-slate-900/10 dark:border-white/10 text-xs text-slate-600 dark:text-slate-400"
                  >
                    Jadwal kategori{' '}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Internal
                    </span>{' '}
                    tidak memerlukan rincian pembayaran.
                  </motion.div>
                )}
              </AnimatePresence>

                </>
              )}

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
                  {editingBooking
                    ? canPartialReschedule && editMode === 'reschedule_partial'
                      ? 'Simpan Reschedule'
                      : 'Simpan Perubahan'
                    : isMultiDateMode && playDates.length > 1
                      ? `Simpan ${playDates.length} Jadwal`
                      : 'Simpan Jadwal'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
