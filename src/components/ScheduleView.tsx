import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  animate,
  AnimatePresence,
  LayoutGroup,
  motion,
  PanInfo,
  useMotionValue,
} from 'motion/react';
import {
  IoChevronBackOutline,
  IoChevronDownOutline,
  IoChevronForwardOutline,
} from 'react-icons/io5';
import {
  ScheduleBooking,
  ScheduleSlotContext,
  VenueSettings,
} from '../types/spil';
import { ScheduleTimetable } from './ScheduleTimetable';

const WEEKDAY_HEADERS = [
  { label: 'Sen', isSunday: false },
  { label: 'Sel', isSunday: false },
  { label: 'Rab', isSunday: false },
  { label: 'Kam', isSunday: false },
  { label: 'Jum', isSunday: false },
  { label: 'Sab', isSunday: false },
  { label: 'Min', isSunday: true },
];

const MONTH_NAMES_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const COLLAPSED_BODY_HEIGHT = 76;
const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const CONTAINER_TRANSITION = { duration: 0.32, ease: SMOOTH_EASE };
const CAROUSEL_TRANSITION = { duration: 0.26, ease: SMOOTH_EASE };

const HEADER_SLIDE_VARIANTS = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 28 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({
    opacity: 0,
    x: -dir * 28,
    pointerEvents: 'none' as const,
  }),
};

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getMondayBasedIndex(date: Date): number {
  const day = date.getDay(); // 0 = Sun, 1 = Mon, ...
  return day === 0 ? 6 : day - 1;
}

function getMondayOfDate(date: Date): Date {
  const clean = startOfDay(date);
  clean.setDate(clean.getDate() - getMondayBasedIndex(clean));
  return clean;
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function getWeekBounds(weekOffset: number): {
  startDate: Date;
  endDate: Date;
  majorityDate: Date;
  startIso: string;
  days: {
    iso: string;
    dayLabel: string;
    dayNumber: string;
    isSunday: boolean;
  }[];
} {
  const currentMonday = getMondayOfDate(new Date());
  const startDate = new Date(currentMonday);
  startDate.setDate(currentMonday.getDate() + weekOffset * 7);

  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + 6);

  const majorityDate = new Date(startDate);
  majorityDate.setDate(startDate.getDate() + 3);

  const days = Array.from({ length: 7 }, (_, index) => {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + index);
    const header = WEEKDAY_HEADERS[index];
    return {
      iso: toIsoDate(d),
      dayLabel: header.label,
      dayNumber: String(d.getDate()).padStart(2, '0'),
      isSunday: header.isSunday,
    };
  });

  return {
    startDate,
    endDate,
    majorityDate,
    startIso: toIsoDate(startDate),
    days,
  };
}

function getWeekOffsetForDate(date: Date, currentMonday: Date): number {
  const targetMonday = getMondayOfDate(date);
  const diffDays = Math.round(
    (targetMonday.getTime() - currentMonday.getTime()) / 86_400_000
  );
  return Math.round(diffDays / 7);
}

function formatWeekRangeLabel(startDate: Date, endDate: Date): string {
  const sameYear = startDate.getFullYear() === endDate.getFullYear();

  const startFormatter = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });

  const endFormatter = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return `${startFormatter.format(startDate)} – ${endFormatter.format(endDate)}`;
}

function buildMonthGrid(year: number, month: number): {
  cells: (Date | null)[];
  rowCount: number;
} {
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const mondayBasedLeading = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalNeeded = mondayBasedLeading + daysInMonth;
  const rows = Math.ceil(totalNeeded / 7);
  const totalCells = rows * 7;

  const cells: (Date | null)[] = [];
  for (let i = 0; i < mondayBasedLeading; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(new Date(year, month, d));
  }
  while (cells.length < totalCells) {
    cells.push(null);
  }
  return { cells, rowCount: rows };
}

function shiftMonth(
  year: number,
  month: number,
  delta: number
): { year: number; month: number } {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

interface ScheduleViewProps {
  bookings: ScheduleBooking[];
  venueSettings: VenueSettings;
  onEditBooking?: (
    booking: ScheduleBooking,
    slotContext?: ScheduleSlotContext
  ) => void;
  onQuickBook?: (playDate: string, court: string, timeSlot: string) => void;
  children?: React.ReactNode;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  bookings,
  venueSettings,
  onEditBooking,
  onQuickBook,
  children,
}) => {
  const today = useMemo(() => startOfDay(new Date()), []);
  const todayIso = useMemo(() => toIsoDate(today), [today]);
  const currentMonday = useMemo(() => getMondayOfDate(today), [today]);

  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedIso, setSelectedIso] = useState<string>(() => todayIso);
  const [open, setOpen] = useState<boolean>(false);
  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const [slidingDir, setSlidingDir] = useState<1 | -1 | null>(null);
  const [panelWidth, setPanelWidth] = useState<number>(360);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef<boolean>(false);
  const animRef = useRef<ReturnType<typeof animate> | null>(null);
  const pendingStepRef = useRef<(() => void) | null>(null);

  const carouselX = useMotionValue(0);

  const prevWeekInfo = useMemo(
    () => getWeekBounds(weekOffset - 1),
    [weekOffset]
  );
  const weekInfo = useMemo(() => getWeekBounds(weekOffset), [weekOffset]);
  const nextWeekInfo = useMemo(
    () => getWeekBounds(weekOffset + 1),
    [weekOffset]
  );

  const activeWeekdayIndex = useMemo(
    () => getMondayBasedIndex(parseIsoDate(selectedIso)),
    [selectedIso]
  );

  // Reference month when collapsed: active date's month if inside visible week, otherwise week's majority month
  const collapsedMonthTarget = useMemo(() => {
    const activeDayInWeek = weekInfo.days.find((d) => d.iso === selectedIso);
    const refDate = activeDayInWeek
      ? parseIsoDate(activeDayInWeek.iso)
      : weekInfo.majorityDate;
    return {
      year: refDate.getFullYear(),
      month: refDate.getMonth(),
    };
  }, [weekInfo, selectedIso]);

  const [viewMonthState, setViewMonthState] = useState<{
    year: number;
    month: number;
  }>(() => collapsedMonthTarget);

  const { year: viewYear, month: viewMonth } = viewMonthState;

  // Measure viewport width accurately for 100% scroll-carousel paging
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setPanelWidth(el.clientWidth);
      }
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Reset carousel offset to 0 synchronously before paint once a completed slide commits
  useLayoutEffect(() => {
    if (!animRef.current) {
      carouselX.set(0);
      setSlidingDir(null);
    }
  }, [weekOffset, viewYear, viewMonth, open, carouselX]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  const prevMonthTarget = useMemo(
    () => shiftMonth(viewYear, viewMonth, -1),
    [viewYear, viewMonth]
  );
  const nextMonthTarget = useMemo(
    () => shiftMonth(viewYear, viewMonth, 1),
    [viewYear, viewMonth]
  );

  const prevMonthGrid = useMemo(
    () => buildMonthGrid(prevMonthTarget.year, prevMonthTarget.month),
    [prevMonthTarget]
  );
  const currentMonthGrid = useMemo(
    () => buildMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );
  const nextMonthGrid = useMemo(
    () => buildMonthGrid(nextMonthTarget.year, nextMonthTarget.month),
    [nextMonthTarget]
  );

  // Use incoming month's row count as soon as a slide starts so height animates in lockstep
  const targetMonthGrid =
    open && slidingDir === -1
      ? prevMonthGrid
      : open && slidingDir === 1
        ? nextMonthGrid
        : currentMonthGrid;

  const targetGridHeight =
    targetMonthGrid.rowCount * 60 + (targetMonthGrid.rowCount - 1) * 4;
  const expandedBodyHeight = 80 + targetGridHeight;

  const stopActiveAnimation = useCallback(() => {
    if (animRef.current) {
      animRef.current.stop();
      animRef.current = null;
    }
    if (pendingStepRef.current) {
      const flush = pendingStepRef.current;
      pendingStepRef.current = null;
      flush();
      carouselX.set(0);
    }
    setSlidingDir(null);
  }, [carouselX]);

  const commitStep = useCallback(
    (dir: 1 | -1) => {
      if (open) {
        setViewMonthState((prev) => shiftMonth(prev.year, prev.month, dir));
      } else {
        setWeekOffset((prevOffset) => {
          const nextOffset = prevOffset + dir;
          const nextWeek = getWeekBounds(nextOffset);
          setSelectedIso((prevIso) => {
            const idx = getMondayBasedIndex(parseIsoDate(prevIso));
            return nextWeek.days[idx].iso;
          });
          return nextOffset;
        });
      }
    },
    [open]
  );

  const slideToStep = useCallback(
    (dir: 1 | -1) => {
      stopActiveAnimation();

      setNavDirection(dir);
      setSlidingDir(dir);
      const width = viewportRef.current?.clientWidth || panelWidth;
      const targetX = dir === 1 ? -width : width;

      pendingStepRef.current = () => {
        commitStep(dir);
      };

      const controls = animate(carouselX, targetX, {
        ...CAROUSEL_TRANSITION,
        onComplete: () => {
          animRef.current = null;
          if (pendingStepRef.current) {
            const fn = pendingStepRef.current;
            pendingStepRef.current = null;
            fn();
          }
        },
      });
      animRef.current = controls;
    },
    [carouselX, commitStep, panelWidth, stopActiveAnimation]
  );

  const handleToggleOpen = () => {
    stopActiveAnimation();
    carouselX.set(0);
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setViewMonthState(collapsedMonthTarget);
      }
      return next;
    });
  };

  const handlePrev = () => slideToStep(-1);
  const handleNext = () => slideToStep(1);

  const handlePanStart = () => {
    stopActiveAnimation();
    if (viewportRef.current && viewportRef.current.clientWidth > 0) {
      setPanelWidth(viewportRef.current.clientWidth);
    }
    isDraggingRef.current = false;
  };

  const handlePan = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (Math.abs(info.offset.x) > 6) {
      isDraggingRef.current = true;
    }
    const width = viewportRef.current?.clientWidth || panelWidth;
    const clampedX = Math.max(-width, Math.min(width, info.offset.x));
    carouselX.set(clampedX);
  };

  const handlePanEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    const width = viewportRef.current?.clientWidth || panelWidth;
    const swipeThreshold = Math.max(40, width * 0.16);
    const velocityThreshold = 260;

    if (
      info.offset.x < -swipeThreshold ||
      info.velocity.x < -velocityThreshold
    ) {
      slideToStep(1);
    } else if (
      info.offset.x > swipeThreshold ||
      info.velocity.x > velocityThreshold
    ) {
      slideToStep(-1);
    } else {
      animRef.current = animate(carouselX, 0, {
        type: 'spring',
        stiffness: 460,
        damping: 36,
        onComplete: () => {
          animRef.current = null;
        },
      });
    }

    setTimeout(() => {
      isDraggingRef.current = false;
    }, 80);
  };

  // Header label updates immediately as soon as a slide commits to the target direction
  const displayWeekInfo =
    !open && slidingDir === -1
      ? prevWeekInfo
      : !open && slidingDir === 1
        ? nextWeekInfo
        : weekInfo;

  const displayMonthTarget =
    open && slidingDir === -1
      ? prevMonthTarget
      : open && slidingDir === 1
        ? nextMonthTarget
        : { year: viewYear, month: viewMonth };

  const weekRangeLabel = useMemo(
    () =>
      formatWeekRangeLabel(displayWeekInfo.startDate, displayWeekInfo.endDate),
    [displayWeekInfo.startDate, displayWeekInfo.endDate]
  );

  const headerLabel = open
    ? `${MONTH_NAMES_LONG[displayMonthTarget.month]} ${displayMonthTarget.year}`
    : weekRangeLabel;

  const renderWeekPanel = (
    days: typeof weekInfo.days,
    highlightedIso: string,
    isCurrentPanel: boolean,
    isFirstPanel = false
  ) => (
    <div
      className={`w-full shrink-0 grid grid-cols-7 gap-1 sm:gap-2 px-2 ${
        isFirstPanel ? '-ml-[100%]' : ''
      }`}
    >
      {days.map((day) => {
        const isSelected = day.iso === highlightedIso;
        const isToday = day.iso === todayIso;

        return (
          <button
            key={day.iso}
            type="button"
            tabIndex={isCurrentPanel ? 0 : -1}
            onClick={() => {
              if (!isCurrentPanel || isDraggingRef.current) return;
              setSelectedIso(day.iso);
            }}
            className={`relative h-[60px] flex flex-col items-center justify-center gap-0.5 px-1 rounded-xl active:scale-[0.96] transition-all duration-150 cursor-pointer ${
              isSelected
                ? day.isSunday
                  ? 'text-white'
                  : 'text-[var(--spil-accent-fg)]'
                : isToday
                  ? day.isSunday
                    ? 'border-[1.5px] border-rose-500/85 dark:border-rose-400/85 text-rose-600 dark:text-rose-400 hover:bg-rose-500/12'
                    : 'border-[1.5px] border-[var(--spil-accent)] text-[var(--spil-accent-text)] hover:bg-[var(--spil-accent-soft)]'
                  : day.isSunday
                    ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/12'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/10'
            }`}
          >
            {isSelected &&
              (isCurrentPanel ? (
                <motion.span
                  layoutId={`schedule-active-pill-${weekInfo.startIso}`}
                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                  className={`absolute inset-0 rounded-xl ${
                    day.isSunday ? 'bg-rose-500' : 'bg-[var(--spil-accent)]'
                  }`}
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-xl ${
                    day.isSunday ? 'bg-rose-500' : 'bg-[var(--spil-accent)]'
                  }`}
                />
              ))}
            <span
              className={`relative z-10 text-[10px] sm:text-xs font-medium transition-colors duration-150 ${
                isSelected
                  ? day.isSunday
                    ? 'text-white/90'
                    : 'text-[var(--spil-accent-fg)] opacity-90'
                  : isToday
                    ? day.isSunday
                      ? 'text-rose-600 dark:text-rose-400 font-semibold'
                      : 'text-[var(--spil-accent-text)] font-semibold'
                    : day.isSunday
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {day.dayLabel}
            </span>
            <span className="relative z-10 text-sm sm:text-base font-mono-tabular font-bold leading-tight">
              {day.dayNumber}
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderMonthPanel = (
    cells: (Date | null)[],
    isCurrentPanel: boolean,
    isFirstPanel = false
  ) => (
    <div
      className={`w-full shrink-0 grid grid-cols-7 gap-y-1 gap-x-1 sm:gap-x-2 px-2 content-start ${
        isFirstPanel ? '-ml-[100%]' : ''
      }`}
    >
      {cells.map((cellDate, idx) => {
        if (!cellDate) {
          return <div key={`empty-${idx}`} className="h-[60px]" />;
        }

        const cellIso = toIsoDate(cellDate);
        const isSunday = cellDate.getDay() === 0;
        const isActiveDate = cellIso === selectedIso;
        const isToday = cellIso === todayIso;

        let cellClasses =
          'text-slate-800 dark:text-slate-200 hover:bg-[var(--spil-accent-soft)]';

        if (isActiveDate) {
          cellClasses = isSunday
            ? 'bg-rose-500 text-white font-bold'
            : 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-bold';
        } else if (isToday) {
          cellClasses = isSunday
            ? 'border-[1.5px] border-rose-500/85 dark:border-rose-400/85 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-500/15'
            : 'border-[1.5px] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-bold hover:bg-[var(--spil-accent-soft)]';
        } else if (isSunday) {
          cellClasses =
            'text-rose-600 dark:text-rose-400 font-semibold hover:bg-rose-500/15';
        }

        return (
          <button
            key={cellIso}
            type="button"
            tabIndex={isCurrentPanel ? 0 : -1}
            onClick={() => {
              if (!isCurrentPanel || isDraggingRef.current) return;
              setSelectedIso(cellIso);
              setWeekOffset(getWeekOffsetForDate(cellDate, currentMonday));
              setOpen(false);
            }}
            className={`h-[60px] rounded-xl text-sm sm:text-base font-mono-tabular font-semibold active:scale-[0.96] transition-all duration-150 flex items-center justify-center cursor-pointer ${cellClasses}`}
          >
            {cellDate.getDate()}
          </button>
        );
      })}
    </div>
  );

  return (
    <LayoutGroup id="schedule-view">
      <div className="flex-1 min-h-0 flex flex-col gap-3 sm:gap-4">
        {/* Unified Borderless Container: Header + Expandable Carousel Area */}
        <motion.div
          ref={containerRef}
          layout="position"
          transition={CONTAINER_TRANSITION}
          className="shrink-0 glass-surface !border-0 relative z-20 rounded-2xl overflow-hidden"
        >
          {/* Fixed-Height Header Bar (56px / h-14) */}
          <div className="h-14 px-3 sm:px-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={open ? 'Bulan sebelumnya' : 'Minggu sebelumnya'}
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] text-slate-800 dark:text-slate-200 hover:bg-slate-900/20 dark:hover:bg-white/10 hover:text-[var(--spil-accent-text)] active:scale-95 transition-all duration-150 cursor-pointer shrink-0"
            >
              <IoChevronBackOutline className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleOpen}
              aria-expanded={open}
              aria-label="Buka atau tutup kalender bulan"
              className="min-w-0 flex-1 h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl hover:bg-slate-900/10 dark:hover:bg-white/10 active:scale-[0.98] transition-all duration-150 cursor-pointer overflow-hidden"
            >
              <div className="relative flex items-center justify-center overflow-hidden">
                <AnimatePresence
                  mode="popLayout"
                  initial={false}
                  custom={navDirection}
                >
                  <motion.span
                    key={headerLabel}
                    custom={navDirection}
                    variants={HEADER_SLIDE_VARIANTS}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={CAROUSEL_TRANSITION}
                    className={`${
                      open ? 'font-display' : 'font-mono-tabular'
                    } text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap truncate`}
                  >
                    {headerLabel}
                  </motion.span>
                </AnimatePresence>
              </div>
              <motion.span
                animate={{ rotate: open ? 180 : 0 }}
                transition={CONTAINER_TRANSITION}
                className="inline-flex shrink-0 text-slate-600 dark:text-slate-300"
              >
                <IoChevronDownOutline className="w-3.5 h-3.5" />
              </motion.span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label={open ? 'Bulan berikutnya' : 'Minggu berikutnya'}
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] text-slate-800 dark:text-slate-200 hover:bg-slate-900/20 dark:hover:bg-white/10 hover:text-[var(--spil-accent-text)] active:scale-95 transition-all duration-150 cursor-pointer shrink-0"
            >
              <IoChevronForwardOutline className="w-4 h-4" />
            </button>
          </div>

          {/* Smoothly Expanding Area inside the Unified Container */}
          <motion.div
            ref={viewportRef}
            initial={false}
            animate={{
              height: open ? expandedBodyHeight : COLLAPSED_BODY_HEIGHT,
            }}
            transition={CONTAINER_TRANSITION}
            className="relative overflow-hidden will-change-[height]"
          >
            <AnimatePresence initial={false}>
              {open ? (
                <motion.div
                  key="month-calendar"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4, pointerEvents: 'none' }}
                  transition={{ duration: 0.24, ease: SMOOTH_EASE }}
                  className="absolute inset-x-0 top-0 pt-1.5 pb-2.5 flex flex-col"
                >
                  {/* Weekday Headers (Mon-Sun, Sunday in Red) */}
                  <div className="h-6 px-2 grid grid-cols-7 gap-1 sm:gap-2 mb-1 items-center">
                    {WEEKDAY_HEADERS.map((day) => (
                      <div
                        key={day.label}
                        className={`text-center text-[10px] font-semibold ${
                          day.isSunday
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {day.label}
                      </div>
                    ))}
                  </div>

                  {/* Live 3-Panel Horizontal Scroll Carousel for Month Grid */}
                  <motion.div
                    initial={false}
                    animate={{ height: targetGridHeight }}
                    transition={CONTAINER_TRANSITION}
                    className="relative w-full overflow-hidden"
                  >
                    <motion.div
                      style={{ x: carouselX }}
                      onPanStart={handlePanStart}
                      onPan={handlePan}
                      onPanEnd={handlePanEnd}
                      className="w-full flex items-start touch-pan-y select-none cursor-grab active:cursor-grabbing"
                    >
                      {renderMonthPanel(prevMonthGrid.cells, false, true)}
                      {renderMonthPanel(currentMonthGrid.cells, true, false)}
                      {renderMonthPanel(nextMonthGrid.cells, false, false)}
                    </motion.div>
                  </motion.div>

                  {/* Centered "Hari Ini" Footer */}
                  <div className="mt-2 flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        stopActiveAnimation();
                        carouselX.set(0);
                        setSelectedIso(todayIso);
                        setWeekOffset(0);
                        setOpen(false);
                      }}
                      className="h-7 px-3 rounded-lg text-xs font-semibold text-[var(--spil-accent-text)] hover:bg-[var(--spil-accent-soft)] active:scale-95 transition-all duration-150 cursor-pointer"
                    >
                      Hari Ini
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="week-strip"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4, pointerEvents: 'none' }}
                  transition={{ duration: 0.24, ease: SMOOTH_EASE }}
                  className="absolute inset-x-0 top-0 h-[76px] py-2 flex items-center overflow-hidden"
                >
                  {/* Live 3-Panel Horizontal Scroll Carousel for Week Strip */}
                  <motion.div
                    style={{ x: carouselX }}
                    onPanStart={handlePanStart}
                    onPan={handlePan}
                    onPanEnd={handlePanEnd}
                    className="w-full flex items-center touch-pan-y select-none cursor-grab active:cursor-grabbing"
                  >
                    {renderWeekPanel(
                      prevWeekInfo.days,
                      prevWeekInfo.days[activeWeekdayIndex].iso,
                      false,
                      true
                    )}
                    {renderWeekPanel(weekInfo.days, selectedIso, true, false)}
                    {renderWeekPanel(
                      nextWeekInfo.days,
                      nextWeekInfo.days[activeWeekdayIndex].iso,
                      false,
                      false
                    )}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>

        {/* Operational Hours + Court Booking Columns below the calendar */}
        <motion.div
          layout="position"
          transition={CONTAINER_TRANSITION}
          className="flex-1 min-h-0 flex flex-col gap-4"
        >
          <ScheduleTimetable
            selectedIso={selectedIso}
            bookings={bookings}
            venueSettings={venueSettings}
            onEditBooking={onEditBooking}
            onQuickBook={onQuickBook}
          />
          {children}
        </motion.div>
      </div>
    </LayoutGroup>
  );
};
