import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { IoShield } from 'react-icons/io5';
import {
  ScheduleBooking,
  ScheduleSlotContext,
  VenueSettings,
} from '../types/spil';
import {
  buildVenueCourtNames,
  doTimeSlotsOverlap,
  formatBookingDiscount,
  generateOperationalTimeSlots,
  getBookingActiveSlotsForDateCourt,
  getIndonesianWeekday,
} from '../utils/format';

interface ScheduleTimetableProps {
  selectedIso: string;
  bookings: ScheduleBooking[];
  venueSettings: VenueSettings;
  onEditBooking?: (
    booking: ScheduleBooking,
    slotContext?: ScheduleSlotContext
  ) => void;
  onQuickBook?: (playDate: string, court: string, timeSlot: string) => void;
}

interface MergedCellItem {
  key: string;
  courtIdx: number;
  startRowIdx: number;
  span: number;
  booking: ScheduleBooking | null;
  timeRangeLabel: string;
  slotLabel: string;
}

function getBookingSpanRangeLabel(slots: string[]): string {
  if (slots.length === 0) return '';
  if (slots.length === 1) return slots[0];
  const firstStart = slots[0].split('-')[0]?.trim() ?? '';
  const lastEnd = slots[slots.length - 1].split('-')[1]?.trim() ?? '';
  if (firstStart && lastEnd) {
    return `${firstStart} - ${lastEnd}`;
  }
  return slots[0];
}

interface BookingCardTheme {
  card: string;
  title: string;
  subtext: string;
}

function getBookingCardTheme(booking: ScheduleBooking): BookingCardTheme {
  if (booking.scheduleType === 'free') {
    return {
      card: 'bg-rose-100/85 dark:bg-rose-950/65 border border-rose-400/50 dark:border-rose-500/35 border-l-[3px] border-l-rose-500 dark:border-l-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/80',
      title: 'text-rose-950 dark:text-rose-50',
      subtext: 'text-rose-900/80 dark:text-rose-200/85',
    };
  }
  if (booking.scheduleType === 'internal') {
    return {
      card: 'bg-amber-100/85 dark:bg-amber-950/65 border border-amber-500/45 dark:border-amber-500/35 border-l-[3px] border-l-amber-600 dark:border-l-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/80',
      title: 'text-amber-950 dark:text-amber-50',
      subtext: 'text-amber-900/80 dark:text-amber-200/85',
    };
  }
  const method = booking.paymentMethod.trim().toLowerCase();
  if (method.includes('ayo') || method.includes('online')) {
    return {
      card: 'bg-emerald-100/85 dark:bg-emerald-950/70 border border-emerald-500/40 dark:border-emerald-500/35 border-l-[3px] border-l-emerald-600 dark:border-l-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950/85',
      title: 'text-emerald-950 dark:text-emerald-50',
      subtext: 'text-emerald-900/80 dark:text-emerald-200/85',
    };
  }
  return {
    card: 'bg-slate-200/85 dark:bg-slate-800/75 border border-slate-400/55 dark:border-slate-500/40 border-l-[3px] border-l-slate-600 dark:border-l-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800/90',
    title: 'text-slate-900 dark:text-slate-100',
    subtext: 'text-slate-700 dark:text-slate-300',
  };
}

export const ScheduleTimetable: React.FC<ScheduleTimetableProps> = ({
  selectedIso,
  bookings,
  venueSettings,
  onEditBooking,
  onQuickBook,
}) => {
  const courts = useMemo(
    () => buildVenueCourtNames(venueSettings.courtCount),
    [venueSettings.courtCount]
  );

  const timeSlots = useMemo(
    () => generateOperationalTimeSlots(venueSettings),
    [venueSettings]
  );

  const bookingsForDate = useMemo(() => {
    const targetMonth = selectedIso.slice(0, 7);
    const targetWeekday = getIndonesianWeekday(selectedIso);

    return bookings.filter((booking) => {
      if (booking.scheduleType === 'membership') {
        return (
          booking.membershipMonth === targetMonth &&
          Boolean(booking.membershipDays?.includes(targetWeekday))
        );
      }
      return booking.playDate === selectedIso;
    });
  }, [bookings, selectedIso]);

  const gridCells = useMemo(() => {
    const items: MergedCellItem[] = [];

    courts.forEach((court, courtIdx) => {
      // Find matching booking per individual 1-hour slot (no multi-hour vertical merge)
      timeSlots.forEach((slot, rowIdx) => {
        let matchedBooking: ScheduleBooking | null = null;
        for (const booking of bookingsForDate) {
          if (!booking.courts.includes(court)) continue;
          const bookedSlots = getBookingActiveSlotsForDateCourt(
            booking,
            selectedIso,
            court
          );
          if (bookedSlots.some((s) => doTimeSlotsOverlap(slot, s))) {
            matchedBooking = booking;
            break;
          }
        }

        if (!matchedBooking) {
          items.push({
            key: `empty-${court}-${slot}`,
            courtIdx,
            startRowIdx: rowIdx,
            span: 1,
            booking: null,
            timeRangeLabel: slot,
            slotLabel: slot,
          });
        } else {
          items.push({
            key: `booked-${court}-${matchedBooking.id}-${slot}`,
            courtIdx,
            startRowIdx: rowIdx,
            span: 1,
            booking: matchedBooking,
            timeRangeLabel: slot,
            slotLabel: slot,
          });
        }
      });
    });

    return items;
  }, [courts, timeSlots, bookingsForDate, selectedIso]);

  const gridTemplateColumns = `minmax(64px, 74px) repeat(${courts.length}, minmax(144px, 1fr))`;
  const gridTemplateRows = `42px repeat(${timeSlots.length}, minmax(66px, 1fr))`;

  return (
    <section
      aria-label="Tabel Jadwal Lapangan"
      className="glass-surface rounded-2xl overflow-hidden flex-1 min-h-0 flex flex-col"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={selectedIso}
          initial={{ opacity: 0.45 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0.45 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="flex-1 min-h-0 overflow-auto"
        >
          <div
            className="grid w-full min-h-full"
            style={{
              gridTemplateColumns,
              gridTemplateRows,
            }}
          >
            {/* Top-left Sticky Header: Jam */}
            <div
              style={{ gridColumn: 1, gridRow: 1 }}
              className="sticky top-0 left-0 z-30 flex items-center justify-center px-2 border-b border-r border-slate-900/12 dark:border-white/12 bg-white/95 dark:bg-[#11203d]/95 backdrop-blur-md"
            >
              <span className="font-display text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                Jam
              </span>
            </div>

            {/* Court Name Column Headers (Sticky Top) */}
            {courts.map((court, courtIdx) => {
              const isLastCol = courtIdx === courts.length - 1;
              return (
                <div
                  key={court}
                  style={{ gridColumn: courtIdx + 2, gridRow: 1 }}
                  className={`sticky top-0 z-20 flex items-center justify-center px-3 border-b border-slate-900/12 dark:border-white/12 bg-white/95 dark:bg-[#11203d]/95 backdrop-blur-md ${
                    isLastCol
                      ? ''
                      : 'border-r border-slate-900/10 dark:border-white/10'
                  }`}
                >
                  <span className="font-display text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {court}
                  </span>
                </div>
              );
            })}

            {/* Left Column: Operational Start Hours Only */}
            {timeSlots.map((slot, rowIdx) => {
              const isLastRow = rowIdx === timeSlots.length - 1;
              const startTime = slot.split('-')[0]?.trim() || slot;
              return (
                <div
                  key={slot}
                  style={{ gridColumn: 1, gridRow: rowIdx + 2 }}
                  className={`sticky left-0 z-10 flex items-center justify-center px-2 border-r border-slate-900/12 dark:border-white/12 bg-white/90 dark:bg-[#0f1c36]/95 backdrop-blur-md ${
                    isLastRow
                      ? ''
                      : 'border-b border-slate-900/10 dark:border-white/10'
                  }`}
                >
                  <span className="font-mono-tabular text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {startTime}
                  </span>
                </div>
              );
            })}

            {/* Right Area: Court Columns with Bookings */}
            {gridCells.map((cell) => {
              const isLastCol = cell.courtIdx === courts.length - 1;
              const isLastRow =
                cell.startRowIdx + cell.span === timeSlots.length;
              const courtName = courts[cell.courtIdx];

              const borderClasses = `${
                isLastCol
                  ? ''
                  : 'border-r border-slate-900/10 dark:border-white/10'
              } ${
                isLastRow
                  ? ''
                  : 'border-b border-slate-900/10 dark:border-white/10'
              }`;

              if (!cell.booking) {
                return (
                  <div
                    key={cell.key}
                    style={{
                      gridColumn: cell.courtIdx + 2,
                      gridRow: `${cell.startRowIdx + 2} / span 1`,
                    }}
                    className={`p-0.5 ${borderClasses}`}
                  >
                    {onQuickBook ? (
                      <button
                        type="button"
                        aria-label={`Tambah jadwal ${courtName} jam ${cell.slotLabel}`}
                        onClick={() =>
                          onQuickBook(selectedIso, courtName, cell.slotLabel)
                        }
                        className="w-full h-full rounded-xl hover:bg-[var(--spil-accent-soft)]/35 transition-colors cursor-pointer"
                      />
                    ) : null}
                  </div>
                );
              }

              const booking = cell.booking;
              const clubText = booking.clubName.trim();
              const hasClub = clubText.length > 0 && clubText !== '-';
              const primaryLabel = hasClub ? clubText : booking.bookerName;
              const secondaryLabel = hasClub ? `PIC: ${booking.bookerName}` : '';
              const cardTheme = getBookingCardTheme(booking);
              const isNoCharge =
                booking.scheduleType === 'internal' ||
                booking.scheduleType === 'free';
              const discText = !isNoCharge
                ? formatBookingDiscount(
                    booking.discountType,
                    booking.discountValue,
                    booking.discountScope
                  )
                : '';
              const discTooltip = discText
                ? ` · Diskon ${discText}${booking.discountNote?.trim() ? ` (${booking.discountNote.trim()})` : ''}`
                : '';

              return (
                <div
                  key={cell.key}
                  style={{
                    gridColumn: cell.courtIdx + 2,
                    gridRow: `${cell.startRowIdx + 2} / span ${cell.span}`,
                  }}
                  className={`p-0.5 ${borderClasses}`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onEditBooking?.(booking, {
                        date: selectedIso,
                        court: courtName,
                        timeSlot: cell.slotLabel,
                      })
                    }
                    title={`${primaryLabel}${secondaryLabel ? ` (${secondaryLabel})` : ''} (${cell.timeRangeLabel})${discTooltip}`}
                    className={`w-full h-full rounded-xl px-2.5 py-1.5 text-left flex flex-col justify-between overflow-hidden transition-all active:scale-[0.98] cursor-pointer ${cardTheme.card}`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs sm:text-[13px] font-semibold truncate leading-tight ${cardTheme.title}`}
                      >
                        {primaryLabel}
                      </div>
                      {secondaryLabel ? (
                        <div
                          className={`text-[11px] truncate leading-tight mt-0.5 ${cardTheme.subtext}`}
                        >
                          {secondaryLabel}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-1.5 min-w-0 mt-0.5">
                      <span
                        className={`text-[11px] font-mono-tabular leading-tight truncate ${cardTheme.subtext}`}
                      >
                        {cell.timeRangeLabel}
                      </span>
                      {booking.scheduleType === 'membership' && (
                        <IoShield
                          aria-label="Membership"
                          className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)]"
                        />
                      )}
                      {booking.scheduleType === 'free' && (
                        <span className="text-[9.5px] font-bold uppercase tracking-wide px-1 py-0.5 rounded bg-rose-500/20 text-rose-800 dark:text-rose-200 shrink-0">
                          Free
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
};
