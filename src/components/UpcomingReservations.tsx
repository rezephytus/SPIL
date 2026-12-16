import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { IoShield } from 'react-icons/io5';
import { ScheduleBooking } from '../types/spil';
import {
  dateToIso,
  getBookingActiveSlotsForDateCourt,
  getIndonesianWeekday,
} from '../utils/format';

export type ReservationKind =
  | 'Manual Book'
  | 'Online Book'
  | 'Membership'
  | 'Free Book'
  | 'Internal';

function parseStartMinutes(playTime: string): number {
  const startPart = playTime.split('-')[0]?.trim() ?? '';
  const [hh, mm] = startPart.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) {
    return Number.MAX_SAFE_INTEGER;
  }
  return hh * 60 + mm;
}

function parseEndMinutes(slots: string[], playTime: string): number {
  const sources = slots.length > 0 ? slots : [playTime];
  let maxEnd = -1;

  for (const raw of sources) {
    const parts = raw.split('-');
    if (parts.length < 2) continue;
    const startPart = parts[0]?.trim() ?? '';
    const endPart = parts[parts.length - 1]?.trim() ?? '';
    const [sh, sm] = startPart.split(':').map(Number);
    const [eh, em] = endPart.split(':').map(Number);
    if (Number.isNaN(eh) || Number.isNaN(em)) continue;

    let endMins = eh * 60 + em;
    const startMins = !Number.isNaN(sh) && !Number.isNaN(sm) ? sh * 60 + sm : -1;
    if (endMins === 0 && startMins >= 0) {
      endMins = 24 * 60;
    }
    if (endMins > maxEnd) {
      maxEnd = endMins;
    }
  }

  return maxEnd >= 0 ? maxEnd : Number.MAX_SAFE_INTEGER;
}

function parseFieldNumber(fieldName: string): number {
  const match = fieldName.match(/\d+/);
  return match ? Number(match[0]) : Number.MAX_SAFE_INTEGER;
}

function formatReservationDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function resolveBookingKind(booking: ScheduleBooking): ReservationKind {
  if (booking.scheduleType === 'membership') return 'Membership';
  if (booking.scheduleType === 'free') return 'Free Book';
  if (booking.scheduleType === 'internal') return 'Internal';
  const method = booking.paymentMethod.trim().toLowerCase();
  if (method.includes('ayo') || method.includes('online')) {
    return 'Online Book';
  }
  return 'Manual Book';
}

function formatCourtPlayTime(slots: string[]): string {
  if (slots.length === 0) return '-';
  if (slots.length === 1) return slots[0];
  const firstStart = slots[0].split('-')[0]?.trim() ?? '';
  const lastEnd = slots[slots.length - 1].split('-')[1]?.trim() ?? '';
  if (firstStart && lastEnd) {
    return `${firstStart} - ${lastEnd}`;
  }
  return slots.join(', ');
}

function getKindTextClasses(kind: ReservationKind): string {
  switch (kind) {
    case 'Online Book':
      return 'text-emerald-700 dark:text-emerald-300';
    case 'Membership':
      return 'text-amber-700 dark:text-amber-300';
    case 'Free Book':
      return 'text-rose-700 dark:text-rose-300';
    case 'Internal':
      return 'text-amber-700 dark:text-amber-300';
    default:
      return 'text-slate-600 dark:text-slate-300';
  }
}

interface UpcomingReservationsProps {
  bookings?: ScheduleBooking[];
}

export const UpcomingReservations: React.FC<UpcomingReservationsProps> = ({
  bookings = [],
}) => {
  const [nowTimestamp, setNowTimestamp] = useState(() => Date.now());

  useEffect(() => {
    const updateClock = () => setNowTimestamp(Date.now());
    const intervalId = window.setInterval(updateClock, 15_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        updateClock();
      }
    };
    window.addEventListener('focus', updateClock);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', updateClock);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const sortedReservations = useMemo(() => {
    const now = new Date(nowTimestamp);
    const todayIso = dateToIso(now);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    const items: {
      id: string;
      isoDate: string;
      playTime: string;
      fieldName: string;
      primaryName: string;
      picName: string;
      kind: ReservationKind;
      formattedDate: string;
    }[] = [];

    const hasNotPassed = (isoDate: string, slots: string[], playTime: string) => {
      if (isoDate > todayIso) return true;
      if (isoDate < todayIso) return false;
      const endMinutes = parseEndMinutes(slots, playTime);
      return endMinutes > nowMinutes;
    };

    for (const booking of bookings) {
      const kind = resolveBookingKind(booking);
      const trimmedClub = booking.clubName?.trim() ?? '';
      const hasClub = trimmedClub.length > 0 && trimmedClub !== '-';
      const primaryName = hasClub ? trimmedClub : booking.bookerName;
      const picName = hasClub ? `PIC: ${booking.bookerName}` : '';

      if (booking.scheduleType === 'membership') {
        for (let offset = 0; offset <= 6; offset++) {
          const targetDate = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate() + offset
          );
          const isoDate = dateToIso(targetDate);
          const weekday = getIndonesianWeekday(isoDate);
          if (
            booking.membershipMonth === isoDate.slice(0, 7) &&
            booking.membershipDays?.includes(weekday)
          ) {
            for (const court of booking.courts) {
              const slots = getBookingActiveSlotsForDateCourt(
                booking,
                isoDate,
                court
              );
              if (slots.length === 0) continue;
              const playTime = formatCourtPlayTime(slots);
              if (!hasNotPassed(isoDate, slots, playTime)) continue;
              items.push({
                id: `${booking.id}-${isoDate}-${court}`,
                isoDate,
                playTime,
                fieldName: court,
                primaryName,
                picName,
                kind,
                formattedDate: formatReservationDate(isoDate),
              });
            }
          }
        }
      } else if (booking.playDate >= todayIso) {
        for (const court of booking.courts) {
          const slots = booking.courtTimeSlots?.[court] ?? booking.timeSlots;
          const playTime = formatCourtPlayTime(slots);
          if (!hasNotPassed(booking.playDate, slots, playTime)) continue;
          items.push({
            id: `${booking.id}-${court}`,
            isoDate: booking.playDate,
            playTime,
            fieldName: court,
            primaryName,
            picName,
            kind,
            formattedDate: formatReservationDate(booking.playDate),
          });
        }
      }
    }

    return items.sort((a, b) => {
      const dateDiff = a.isoDate.localeCompare(b.isoDate);
      if (dateDiff !== 0) return dateDiff;

      const startDiff =
        parseStartMinutes(a.playTime) - parseStartMinutes(b.playTime);
      if (startDiff !== 0) return startDiff;

      return parseFieldNumber(a.fieldName) - parseFieldNumber(b.fieldName);
    });
  }, [bookings, nowTimestamp]);

  return (
    <section
      aria-label="Daftar Reservasi Terdekat"
      className="relative z-10 pt-0 space-y-2.5"
    >
      {sortedReservations.length === 0 ? (
        <div className="glass-tile px-4 py-6 rounded-xl text-center text-xs text-slate-500 dark:text-slate-400">
          Belum ada reservasi terdekat.
        </div>
      ) : (
        sortedReservations.map((item, idx) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.18,
              delay: Math.min(idx * 0.012, 0.25),
              ease: [0.16, 1, 0.3, 1],
            }}
            className="glass-tile flex items-center gap-3.5 px-4 py-[18px] rounded-xl transition-colors"
          >
            <span className="text-xs font-mono-tabular font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              {item.playTime}
            </span>

            <span
              aria-hidden="true"
              className="h-9 w-px bg-slate-900/15 dark:bg-white/15 shrink-0"
            />

            <div className="min-w-0 flex-1 flex flex-col gap-1">
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
                    <span className="text-xs font-mono-tabular font-medium text-[var(--spil-accent-text)] whitespace-nowrap shrink-0">
                      {item.fieldName}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {item.primaryName}
                    </span>
                  </div>
                  {item.picName && (
                    <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate mt-0.5">
                      {item.picName}
                    </div>
                  )}
                </div>

                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${getKindTextClasses(
                    item.kind
                  )}`}
                >
                  {item.kind === 'Membership' && (
                    <IoShield
                      aria-hidden="true"
                      className="w-3 h-3 text-amber-500 dark:text-amber-400 shrink-0"
                    />
                  )}
                  <span>{item.kind}</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                  {item.formattedDate}
                </span>
              </div>
            </div>
          </motion.div>
        ))
      )}
    </section>
  );
};
