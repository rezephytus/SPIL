import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ScheduleBooking, VenueSettings } from '../types/spil';
import {
  buildVenueCourtNames,
  doTimeSlotsOverlap,
  generateOperationalTimeSlots,
  getIndonesianWeekday,
} from '../utils/format';

interface ScheduleTimetableProps {
  selectedIso: string;
  bookings: ScheduleBooking[];
  venueSettings: VenueSettings;
  onEditBooking?: (booking: ScheduleBooking) => void;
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

function getBookingCardClasses(booking: ScheduleBooking): string {
  switch (booking.scheduleType) {
    case 'membership':
      return 'bg-emerald-500/16 dark:bg-emerald-500/18 border border-emerald-500/40 border-l-[3px] border-l-emerald-500 hover:bg-emerald-500/24';
    case 'internal':
      return 'bg-amber-500/16 dark:bg-amber-500/18 border border-amber-500/40 border-l-[3px] border-l-amber-500 hover:bg-amber-500/24';
    default:
      return 'bg-[var(--spil-accent-soft)] border border-[var(--spil-accent)]/45 border-l-[3px] border-l-[var(--spil-accent)] hover:brightness-105';
  }
}

function getCategoryShortLabel(booking: ScheduleBooking): string {
  if (booking.scheduleType === 'membership') return 'Member';
  if (booking.scheduleType === 'internal') return 'Internal';
  return 'Regular';
}

function getCategoryBadgeClasses(booking: ScheduleBooking): string {
  switch (booking.scheduleType) {
    case 'membership':
      return 'text-emerald-700 dark:text-emerald-300';
    case 'internal':
      return 'text-amber-700 dark:text-amber-300';
    default:
      return 'text-[var(--spil-accent-text)]';
  }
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
      // Find matching booking per row index
      const rowBookings: (ScheduleBooking | null)[] = timeSlots.map((slot) => {
        for (const booking of bookingsForDate) {
          if (!booking.courts.includes(court)) continue;
          const bookedSlots =
            booking.courtTimeSlots?.[court] ?? booking.timeSlots;
          if (bookedSlots.some((s) => doTimeSlotsOverlap(slot, s))) {
            return booking;
          }
        }
        return null;
      });

      let rowIdx = 0;
      while (rowIdx < timeSlots.length) {
        const currentBooking = rowBookings[rowIdx];
        if (!currentBooking) {
          items.push({
            key: `empty-${court}-${timeSlots[rowIdx]}`,
            courtIdx,
            startRowIdx: rowIdx,
            span: 1,
            booking: null,
            timeRangeLabel: timeSlots[rowIdx],
            slotLabel: timeSlots[rowIdx],
          });
          rowIdx += 1;
          continue;
        }

        let span = 1;
        while (
          rowIdx + span < timeSlots.length &&
          rowBookings[rowIdx + span]?.id === currentBooking.id
        ) {
          span += 1;
        }

        const spannedSlots = timeSlots.slice(rowIdx, rowIdx + span);
        items.push({
          key: `booked-${court}-${currentBooking.id}-${rowIdx}`,
          courtIdx,
          startRowIdx: rowIdx,
          span,
          booking: currentBooking,
          timeRangeLabel: getBookingSpanRangeLabel(spannedSlots),
          slotLabel: timeSlots[rowIdx],
        });

        rowIdx += span;
      }
    });

    return items;
  }, [courts, timeSlots, bookingsForDate]);

  const gridTemplateColumns = `minmax(64px, 74px) repeat(${courts.length}, minmax(138px, 1fr))`;
  const gridTemplateRows = `42px repeat(${timeSlots.length}, minmax(56px, 1fr))`;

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
              className="sticky top-0 left-0 z-30 flex items-center justify-center px-2 border-b border-r border-slate-900/12 dark:border-white/12 bg-[#c2cedd]/95 dark:bg-[#070d1e]/95 backdrop-blur-md"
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
                  className={`sticky top-0 z-20 flex items-center justify-center px-3 border-b border-slate-900/12 dark:border-white/12 bg-[#c2cedd]/95 dark:bg-[#070d1e]/95 backdrop-blur-md ${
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
                  className={`sticky left-0 z-10 flex items-center justify-center px-2 border-r border-slate-900/12 dark:border-white/12 bg-[#c6d2e0]/95 dark:bg-[#060b1a]/95 backdrop-blur-md ${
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
                    onClick={() => onEditBooking?.(booking)}
                    title={`${booking.bookerName}${clubText ? ` · ${clubText}` : ''} (${cell.timeRangeLabel})`}
                    className={`w-full h-full rounded-xl px-2.5 py-1 text-left flex flex-col justify-between overflow-hidden transition-all active:scale-[0.98] cursor-pointer ${getBookingCardClasses(
                      booking
                    )}`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate leading-snug">
                        {booking.bookerName}
                      </div>
                      {clubText ? (
                        <div className="text-[10px] text-slate-700 dark:text-slate-300 truncate leading-tight mt-0.5">
                          {clubText}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-1.5 min-w-0 mt-0.5">
                      <span className="text-[10px] font-mono-tabular text-slate-600 dark:text-slate-300 truncate">
                        {cell.timeRangeLabel}
                      </span>
                      <span
                        className={`text-[9px] font-semibold uppercase tracking-wide shrink-0 ${getCategoryBadgeClasses(
                          booking
                        )}`}
                      >
                        {getCategoryShortLabel(booking)}
                      </span>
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
