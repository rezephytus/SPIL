import {
  DiscountScope,
  DiscountType,
  ScheduleBooking,
  ScheduleType,
  SpilEntry,
  VenuePriceRule,
  VenueSettings,
} from '../types/spil';

export function formatRupiah(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return amount < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function normalizePhoneNumber(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) return '';
  const stripped = digits.startsWith('+') ? digits.slice(1) : digits;
  if (stripped.startsWith('62') && stripped.length >= 9) {
    return `0${stripped.slice(2)}`;
  }
  return stripped;
}

export function formatBookingDiscount(
  discountType?: DiscountType,
  discountValue?: number,
  discountScope?: DiscountScope
): string {
  if (!discountValue || discountValue <= 0) return '';
  const base =
    discountType === 'percent'
      ? `${discountValue}%`
      : formatRupiah(discountValue);
  return discountScope === 'per_hour' ? `${base}/jam` : base;
}

export function computeNetHourlyRate(
  hourlyRate: number,
  discountType?: DiscountType,
  discountValue?: number
): number {
  if (hourlyRate <= 0) return 0;
  if (!discountValue || discountValue <= 0) return hourlyRate;
  if (discountType === 'percent') {
    return Math.max(0, Math.round(hourlyRate * (1 - discountValue / 100)));
  }
  return Math.max(0, Math.round(hourlyRate - discountValue));
}

export function isHolidayDate(
  isoDate: string,
  venue: VenueSettings
): boolean {
  if (!isoDate) return false;
  if (Array.isArray(venue.holidayDates) && venue.holidayDates.includes(isoDate)) {
    return true;
  }
  if (venue.sundayAsHoliday) {
    return getIndonesianWeekday(isoDate) === 'Minggu';
  }
  return false;
}

export function getSlotHoursFraction(timeSlot: string): number {
  const bounds = parseSlotMinutes(timeSlot);
  if (!bounds) return 1;
  const mins = Math.max(0, bounds[1] - bounds[0]);
  return mins > 0 ? mins / 60 : 1;
}

export function resolveSlotHourlyRate(
  venue: VenueSettings,
  isoDate: string,
  court: string,
  timeSlot: string
): { rate: number; rule?: VenuePriceRule } {
  const baseRate = Math.max(0, venue.hourlyRate || 0);
  const rules = Array.isArray(venue.priceRules) ? venue.priceRules : [];
  if (rules.length === 0) {
    return { rate: baseRate };
  }

  const weekday = isoDate ? getIndonesianWeekday(isoDate) : '';
  const isHoliday = isoDate ? isHolidayDate(isoDate, venue) : false;
  const slotBounds = parseSlotMinutes(timeSlot);

  let bestRule: VenuePriceRule | undefined;
  let bestScore = -1;

  for (const rule of rules) {
    if (!rule.enabled || rule.hourlyRate < 0) continue;

    // 1. Court match
    const courtMatched =
      rule.courtTarget === 'all' ||
      (Array.isArray(rule.courtTarget) && rule.courtTarget.includes(court));
    if (!courtMatched) continue;

    // 2. Day scope match
    let dayMatched = false;
    let dayScore = 10;
    if (rule.dayScope === 'all') {
      dayMatched = true;
      dayScore = 10;
    } else if (rule.dayScope === 'holiday') {
      dayMatched = isHoliday;
      dayScore = 30;
    } else if (rule.dayScope === 'specific_days') {
      dayMatched =
        Boolean(weekday) &&
        Array.isArray(rule.daysOfWeek) &&
        rule.daysOfWeek.includes(weekday);
      dayScore = 20;
    }
    if (!dayMatched) continue;

    // 3. Optional time-range match
    let timeScore = 0;
    if (rule.useTimeRange) {
      if (!slotBounds) continue;
      const ruleStartMins = Math.max(0, rule.startHour ?? 0) * 60;
      const ruleEndMins = Math.min(24, rule.endHour ?? 24) * 60;
      const overlaps =
        slotBounds[0] < ruleEndMins && ruleStartMins < slotBounds[1];
      if (!overlaps) continue;
      timeScore = 5;
    }

    const courtScore = rule.courtTarget === 'all' ? 1 : 4;
    const score = dayScore + courtScore + timeScore;

    if (score >= bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  if (bestRule) {
    return { rate: bestRule.hourlyRate, rule: bestRule };
  }
  return { rate: baseRate };
}

export function calculateCourtDatePrice(params: {
  venue: VenueSettings;
  isoDate: string;
  courts: string[];
  activeCourtSlots: Record<string, string[]>;
  scheduleType: ScheduleType;
  discountType?: DiscountType;
  discountValue?: number;
  discountScope?: DiscountScope;
}): {
  grossAmount: number;
  netAmount: number;
  totalHours: number;
  appliedRules: string[];
} {
  const {
    venue,
    isoDate,
    courts,
    activeCourtSlots,
    scheduleType,
    discountType = 'nominal',
    discountValue = 0,
    discountScope = 'per_hour',
  } = params;

  if (scheduleType === 'internal' || scheduleType === 'free') {
    return {
      grossAmount: 0,
      netAmount: 0,
      totalHours: 0,
      appliedRules: [],
    };
  }

  let grossAmount = 0;
  let perHourNetSum = 0;
  let totalHours = 0;
  const appliedRulesSet = new Set<string>();

  for (const court of courts) {
    const slots = activeCourtSlots[court] ?? [];
    for (const slot of slots) {
      const hours = getSlotHoursFraction(slot);
      totalHours += hours;
      const { rate, rule } = resolveSlotHourlyRate(venue, isoDate, court, slot);
      if (rule?.label) appliedRulesSet.add(rule.label);
      const slotGross = rate * hours;
      grossAmount += slotGross;

      if (discountValue > 0 && discountScope === 'per_hour') {
        const netRate = computeNetHourlyRate(rate, discountType, discountValue);
        perHourNetSum += netRate * hours;
      } else {
        perHourNetSum += slotGross;
      }
    }
  }

  const roundedGross = Math.round(grossAmount);
  let netAmount = Math.round(perHourNetSum);
  if (discountValue > 0 && discountScope === 'total') {
    netAmount =
      discountType === 'percent'
        ? Math.max(0, Math.round(roundedGross * (1 - discountValue / 100)))
        : Math.max(0, Math.round(roundedGross - discountValue));
  }

  return {
    grossAmount: roundedGross,
    netAmount,
    totalHours: Math.round(totalHours * 100) / 100,
    appliedRules: Array.from(appliedRulesSet),
  };
}

export function countMembershipSessionDays(
  membershipMonth: string,
  membershipDays: string[]
): number {
  if (!membershipMonth || membershipDays.length === 0) return 0;
  const [yStr, mStr] = membershipMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (Number.isNaN(year) || Number.isNaN(month) || month < 1 || month > 12) {
    return 0;
  }
  const daysInMonth = new Date(year, month, 0).getDate();
  let count = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const weekday = getIndonesianWeekday(iso);
    if (membershipDays.includes(weekday)) {
      count += 1;
    }
  }
  return count;
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}Rp ${abs}`;
}

export function formatTanggal(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatTanggalPendek(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function getLocalIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalIsoMonth(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatBulanTahun(ym: string): string {
  if (!ym) return '-';
  const parts = ym.split('-').map(Number);
  if (parts.length < 2 || parts.some(isNaN)) return ym;
  const date = new Date(parts[0], parts[1] - 1, 1);
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function dateToIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMondayOfWeek(date: Date): Date {
  const clean = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = clean.getDay(); // 0 = Sun, 1 = Mon, ...
  const diff = day === 0 ? -6 : 1 - day;
  clean.setDate(clean.getDate() + diff);
  return clean;
}

/**
 * Returns the 7 ISO dates (Senin - Minggu) for the requested weekOffset (0 = current week).
 */
export function getChartWeekDates(weekOffset = 0): string[] {
  const monday = getMondayOfWeek(new Date());
  monday.setDate(monday.getDate() + weekOffset * 7);

  return Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    return dateToIso(d);
  });
}

function formatMinutesAsClock(totalMinutes: number): string {
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function generateOperationalTimeSlots(
  venue: VenueSettings
): string[] {
  const startMinutes = Math.max(0, venue.openHour) * 60;
  const endMinutes = Math.min(24, Math.max(venue.openHour + 1, venue.closeHour)) * 60;
  const step = Math.max(30, venue.slotDurationMinutes || 60);

  const slots: string[] = [];
  for (let m = startMinutes; m + step <= endMinutes; m += step) {
    slots.push(`${formatMinutesAsClock(m)} - ${formatMinutesAsClock(m + step)}`);
  }
  return slots;
}

export function buildVenueCourtNames(courtCount: number): string[] {
  const safeCount = Math.max(1, Math.min(24, Math.round(courtCount)));
  return Array.from({ length: safeCount }, (_, i) => {
    const num = String(i + 1).padStart(2, '0');
    return `Lapangan ${num}`;
  });
}

const INDONESIAN_WEEKDAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export function getIndonesianWeekday(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return '';
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return INDONESIAN_WEEKDAYS[date.getDay()] ?? '';
}

function parseSlotMinutes(slot: string): [number, number] | null {
  const match = slot.match(/^(\d{2}):(\d{2})\s*-\s*(\d{2}):(\d{2})$/);
  if (!match) return null;
  const start = Number(match[1]) * 60 + Number(match[2]);
  const end = Number(match[3]) * 60 + Number(match[4]);
  return [start, end];
}

export function doTimeSlotsOverlap(slotA: string, slotB: string): boolean {
  if (slotA === slotB) return true;
  const rangeA = parseSlotMinutes(slotA);
  const rangeB = parseSlotMinutes(slotB);
  if (!rangeA || !rangeB) return false;
  return rangeA[0] < rangeB[1] && rangeB[0] < rangeA[1];
}

function doesBookingMatchTargetSchedule(
  booking: ScheduleBooking,
  target: {
    scheduleType: ScheduleType;
    playDate: string;
    membershipMonth: string;
    membershipDays: string[];
  }
): boolean {
  if (target.scheduleType === 'membership') {
    if (!target.membershipMonth || target.membershipDays.length === 0) {
      return false;
    }
    if (booking.scheduleType === 'membership') {
      const bookingDays = booking.membershipDays ?? [];
      return (
        booking.membershipMonth === target.membershipMonth &&
        bookingDays.some((d) => target.membershipDays.includes(d))
      );
    }
    const bookingMonth = booking.playDate.slice(0, 7);
    const bookingWeekday = getIndonesianWeekday(booking.playDate);
    return (
      bookingMonth === target.membershipMonth &&
      target.membershipDays.includes(bookingWeekday)
    );
  }

  // Target is regular or internal on a specific playDate
  if (!target.playDate) return false;
  if (booking.scheduleType === 'membership') {
    const targetMonth = target.playDate.slice(0, 7);
    const targetWeekday = getIndonesianWeekday(target.playDate);
    return (
      booking.membershipMonth === targetMonth &&
      Boolean(booking.membershipDays?.includes(targetWeekday))
    );
  }

  return booking.playDate === target.playDate;
}

export function getBookingActiveSlotsForDateCourt(
  booking: ScheduleBooking,
  isoDate: string,
  court: string
): string[] {
  const baseSlots = booking.courtTimeSlots?.[court] ?? booking.timeSlots;
  if (!booking.excludedSlots || booking.excludedSlots.length === 0) {
    return baseSlots;
  }
  return baseSlots.filter(
    (slot) =>
      !booking.excludedSlots!.some(
        (ex) =>
          ex.date === isoDate && ex.court === court && ex.timeSlot === slot
      )
  );
}

export function getOccupiedTimeSlots(params: {
  bookings: ScheduleBooking[];
  timeSlots: string[];
  selectedCourts: string[];
  scheduleType: ScheduleType;
  playDate: string;
  playDates?: string[];
  membershipMonth: string;
  membershipDays: string[];
  ignoreBookingId?: string;
  ignoreSlotTarget?: {
    bookingId: string;
    date: string;
    court: string;
    slots: string[];
  };
}): Map<string, string> {
  const occupied = new Map<string, string>();
  const {
    bookings,
    timeSlots,
    selectedCourts,
    scheduleType,
    playDate,
    playDates,
    membershipMonth,
    membershipDays,
    ignoreBookingId,
    ignoreSlotTarget,
  } = params;

  if (selectedCourts.length === 0) {
    return occupied;
  }

  const targetDates =
    scheduleType === 'membership'
      ? [playDate]
      : playDates && playDates.length > 0
        ? playDates
        : playDate
          ? [playDate]
          : [];

  const isMultiDate = scheduleType !== 'membership' && targetDates.length > 1;

  for (const booking of bookings) {
    if (ignoreBookingId && booking.id === ignoreBookingId) continue;

    const matchingCourts = booking.courts.filter((c) =>
      selectedCourts.includes(c)
    );
    if (matchingCourts.length === 0) continue;

    if (scheduleType === 'membership') {
      if (
        !doesBookingMatchTargetSchedule(booking, {
          scheduleType,
          playDate,
          membershipMonth,
          membershipDays,
        })
      ) {
        continue;
      }

      for (const court of matchingCourts) {
        const bookedSlotsForCourt = playDate
          ? getBookingActiveSlotsForDateCourt(booking, playDate, court)
          : (booking.courtTimeSlots?.[court] ?? booking.timeSlots);
        for (const candidateSlot of timeSlots) {
          if (occupied.has(candidateSlot)) continue;
          const hasOverlap = bookedSlotsForCourt.some((bookedSlot) =>
            doTimeSlotsOverlap(candidateSlot, bookedSlot)
          );
          if (hasOverlap) {
            occupied.set(
              candidateSlot,
              `Sudah terisi (${court} · ${booking.bookerName})`
            );
          }
        }
      }
      continue;
    }

    for (const targetDate of targetDates) {
      if (
        !doesBookingMatchTargetSchedule(booking, {
          scheduleType,
          playDate: targetDate,
          membershipMonth,
          membershipDays,
        })
      ) {
        continue;
      }

      for (const court of matchingCourts) {
        let bookedSlotsForCourt = getBookingActiveSlotsForDateCourt(
          booking,
          targetDate,
          court
        );
        if (
          ignoreSlotTarget &&
          booking.id === ignoreSlotTarget.bookingId &&
          targetDate === ignoreSlotTarget.date &&
          court === ignoreSlotTarget.court
        ) {
          bookedSlotsForCourt = bookedSlotsForCourt.filter(
            (s) => !ignoreSlotTarget.slots.includes(s)
          );
        }

        for (const candidateSlot of timeSlots) {
          if (occupied.has(candidateSlot)) continue;
          const hasOverlap = bookedSlotsForCourt.some((bookedSlot) =>
            doTimeSlotsOverlap(candidateSlot, bookedSlot)
          );
          if (hasOverlap) {
            occupied.set(
              candidateSlot,
              isMultiDate
                ? `Sudah terisi (${formatTanggalPendek(targetDate)} · ${court} · ${booking.bookerName})`
                : `Sudah terisi (${court} · ${booking.bookerName})`
            );
          }
        }
      }
    }
  }

  return occupied;
}

export function exportEntriesToCsv(entries: SpilEntry[]): void {
  const headers = [
    'Tanggal',
    'Tipe',
    'Keterangan',
    'Kategori',
    'Lokasi Lapangan',
    'Petugas',
    'Metode',
    'Nominal (IDR)',
    'Catatan',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((e) => [
    e.date,
    e.type === 'income' ? 'Pendapatan' : 'Pemakaian',
    e.title,
    e.category,
    e.location,
    e.pic,
    e.method,
    e.amount,
    e.notes,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `spil-laporan-${getLocalIsoDate()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportBookingsToCsv(bookings: ScheduleBooking[]): void {
  const headers = [
    'Tanggal Main',
    'Kategori',
    'Nama Pemesan',
    'Nama Klub',
    'Lapangan',
    'Jam Main',
    'Metode Pembayaran',
    'Tanggal Pembayaran',
    'Diskon',
    'Keterangan Diskon',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const formatBookingTimeSummary = (b: ScheduleBooking): string => {
    if (!b.courtTimeSlots || b.courts.length <= 1) {
      return b.timeSlots.join('; ');
    }
    const firstSlots = (b.courtTimeSlots[b.courts[0]] ?? b.timeSlots).join('; ');
    const allSame = b.courts.every(
      (c) => (b.courtTimeSlots?.[c] ?? b.timeSlots).join('; ') === firstSlots
    );
    if (allSame) return firstSlots;
    return b.courts
      .map((c) => `${c}: ${(b.courtTimeSlots?.[c] ?? b.timeSlots).join(', ')}`)
      .join(' | ');
  };

  const rows = bookings.map((b) => {
    const jadwalDisplay =
      b.scheduleType === 'membership' && b.membershipMonth
        ? `${formatBulanTahun(b.membershipMonth)}${
            b.membershipDays && b.membershipDays.length > 0
              ? ` (${b.membershipDays.join(', ')})`
              : ''
          }`
        : b.playDate;

    const isNoCharge =
      b.scheduleType === 'internal' || b.scheduleType === 'free';
    const discountDisplay = isNoCharge
      ? '-'
      : formatBookingDiscount(
          b.discountType,
          b.discountValue,
          b.discountScope
        ) || '-';
    const discountNoteDisplay =
      isNoCharge || !b.discountValue || b.discountValue <= 0
        ? '-'
        : b.discountNote?.trim() || '-';

    return [
      jadwalDisplay,
      b.scheduleType === 'regular'
        ? 'Regular'
        : b.scheduleType === 'membership'
          ? 'Membership'
          : b.scheduleType === 'free'
            ? 'Free Book'
            : 'Internal',
      b.bookerName,
      b.clubName.trim() || '-',
      b.courts.join('; '),
      formatBookingTimeSummary(b),
      b.scheduleType === 'internal'
        ? '-'
        : b.scheduleType === 'free'
          ? 'Free Book'
          : b.paymentMethod,
      isNoCharge ? '-' : b.paymentDate || '-',
      discountDisplay,
      discountNoteDisplay,
    ];
  });

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `spil-jadwal-${getLocalIsoDate()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportEntriesToJson(entries: SpilEntry[]): void {
  const payload = {
    app: 'SPIL — System Pencatatan Income Lapangan',
    exportedAt: new Date().toISOString(),
    totalEntries: entries.length,
    entries,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `spil-backup-${getLocalIsoDate()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
