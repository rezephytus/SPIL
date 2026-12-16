import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  DEFAULT_REPORT_TEMPLATE,
  ReportTemplateSettings,
  ScheduleBooking,
  SpilEntry,
  UploadedReportTemplate,
  UploadedTableColumnKey,
  UploadedTemplateMarginInfo,
} from '../types/spil';
import {
  dateToIso,
  formatBookingDiscount,
  formatRupiah,
  formatTanggal,
  formatTanggalPendek,
  getBookingActiveSlotsForDateCourt,
  getChartWeekDates,
  getIndonesianWeekday,
} from './format';

export type ExportRangeMode = 'weekly' | 'monthly';
export type ExportFormat = 'pdf' | 'csv' | 'excel' | 'png';
export type ExportPaperSize = 'a4' | 'a5' | 'letter' | 'f4';
export type ExportOrientation = 'portrait' | 'landscape';

export interface ExportReportConfig {
  rangeMode: ExportRangeMode;
  periodOffset: number;
  format: ExportFormat;
  paperSize: ExportPaperSize;
  orientation: ExportOrientation;
}

export interface PeriodScheduleOccurrence {
  playDate: string;
  category: 'Regular' | 'Membership' | 'Free Book' | 'Internal';
  bookerName: string;
  clubName: string;
  courts: string;
  timeSlots: string;
  durationHours: number;
  amount: number;
  paymentMethod: string;
  paymentDate: string;
  discount: string;
  discountNote: string;
  notes: string;
  isMembership: boolean;
  isFreeBook: boolean;
}

export interface ChampionsReportBreakdown {
  ayoCount: number;
  manualCount: number;
  totalCount: number;
  ayoAmount: number;
  manualAmount: number;
  totalAmount: number;
  totalDurationHours: number;
  reservationDeltaPct: number | null;
  revenueDeltaPct: number | null;
}

export interface PreparedReportData {
  startIso: string;
  endIso: string;
  rangeTitle: string;
  fileSlug: string;
  entries: SpilEntry[];
  schedules: PeriodScheduleOccurrence[];
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  champions: ChampionsReportBreakdown;
}

export const PAPER_DIMENSIONS_MM: Record<
  ExportPaperSize,
  { label: string; sublabel: string; width: number; height: number }
> = {
  a4: { label: 'A4', sublabel: '210 × 297 mm', width: 210, height: 297 },
  a5: { label: 'A5', sublabel: '148 × 210 mm', width: 148, height: 210 },
  letter: { label: 'Letter', sublabel: '216 × 279 mm', width: 215.9, height: 279.4 },
  f4: { label: 'F4', sublabel: '215 × 330 mm', width: 215, height: 330 },
};

function parseSlotTimeBounds(slot: string): [number, number] | null {
  const match = slot.match(/(\d{1,2})[.:](\d{2})\s*[-–—]\s*(\d{1,2})[.:](\d{2})/);
  if (!match) return null;
  const start = Number(match[1]) * 60 + Number(match[2]);
  const end = Number(match[3]) * 60 + Number(match[4]);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return [start, end];
}

function formatMinutesDot(totalMins: number): string {
  const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const mm = String(totalMins % 60).padStart(2, '0');
  return `${hh}.${mm}`;
}

function computeSlotsDurationHours(slots: string[]): number {
  if (slots.length === 0) return 0;
  let totalMins = 0;
  for (const s of slots) {
    const bounds = parseSlotTimeBounds(s);
    totalMins += bounds ? bounds[1] - bounds[0] : 60;
  }
  return Math.round((totalMins / 60) * 100) / 100;
}

function formatMergedSlotsDot(slots: string[]): string {
  if (slots.length === 0) return '-';
  const parsed = slots
    .map((s) => ({ raw: s, bounds: parseSlotTimeBounds(s) }))
    .filter((item): item is { raw: string; bounds: [number, number] } => item.bounds !== null)
    .sort((a, b) => a.bounds[0] - b.bounds[0]);

  if (parsed.length === 0) return slots.join(', ');

  const merged: [number, number][] = [];
  for (const item of parsed) {
    const last = merged[merged.length - 1];
    if (last && item.bounds[0] <= last[1]) {
      last[1] = Math.max(last[1], item.bounds[1]);
    } else {
      merged.push([item.bounds[0], item.bounds[1]]);
    }
  }
  return merged
    .map(([s, e]) => `${formatMinutesDot(s)} - ${formatMinutesDot(e)}`)
    .join(', ');
}

function formatCourtDisplay(court: string): string {
  const match = court.trim().match(/^(lapangan|court)\s*0*(\d+)$/i);
  if (match) {
    return `Lapangan ${Number(match[2])}`;
  }
  return court.trim();
}

function formatDateSlash(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate || '-';
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function hexToRgbTuple(
  hex: string | undefined,
  fallback: [number, number, number] = [254, 226, 226]
): [number, number, number] {
  if (!hex) return fallback;
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function formatRpDot(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded <= 0) return 'Rp. -';
  const formatted = new Intl.NumberFormat('id-ID').format(rounded);
  return `Rp. ${formatted}`;
}

function formatDurationLabel(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return '0 Jam';
  const clean = Number.isInteger(hours)
    ? String(hours)
    : hours.toFixed(1).replace('.', ',');
  return `${clean} Jam`;
}

function formatLongDateIndonesian(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatPeriodSpanIndonesian(startIso: string, endIso: string): string {
  const sParts = startIso.split('-').map(Number);
  const eParts = endIso.split('-').map(Number);
  if (sParts.length !== 3 || eParts.length !== 3) return `${startIso} - ${endIso}`;
  if (startIso === endIso) return formatLongDateIndonesian(startIso);
  if (sParts[0] === eParts[0] && sParts[1] === eParts[1]) {
    const endFull = formatLongDateIndonesian(endIso);
    return `${String(sParts[2]).padStart(2, '0')} - ${endFull}`;
  }
  return `${formatLongDateIndonesian(startIso)} - ${formatLongDateIndonesian(endIso)}`;
}

function extractCityName(venueAddress: string): string {
  const clean = venueAddress.trim();
  if (!clean) return 'Tangerang';
  const firstPart = clean.split(',')[0].trim();
  if (/^\s*(jl\.|jalan|gang|gg\.|blok|komplek|ruko|no\.)/i.test(firstPart)) {
    const parts = clean.split(',').map((p) => p.trim()).filter(Boolean);
    return parts.length > 1 ? parts[parts.length - 1] : 'Tangerang';
  }
  return firstPart || 'Tangerang';
}

function isAyoMethod(method: string): boolean {
  return method.toLowerCase().includes('ayo');
}

export function getExportRangeBounds(
  rangeMode: ExportRangeMode,
  periodOffset: number
): { startIso: string; endIso: string; rangeTitle: string; fileSlug: string } {
  if (rangeMode === 'weekly') {
    const dates = getChartWeekDates(periodOffset);
    const startIso = dates[0];
    const endIso = dates[dates.length - 1];
    const year = endIso.slice(0, 4);
    return {
      startIso,
      endIso,
      rangeTitle: `${formatTanggalPendek(startIso)} – ${formatTanggalPendek(endIso)} ${year}`,
      fileSlug: `mingguan-${startIso}_${endIso}`,
    };
  }

  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth() + periodOffset, 1);
  const lastDay = new Date(
    firstDay.getFullYear(),
    firstDay.getMonth() + 1,
    0
  );
  const startIso = dateToIso(firstDay);
  const endIso = dateToIso(lastDay);
  const monthLabel = new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(firstDay);

  return {
    startIso,
    endIso,
    rangeTitle: monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1),
    fileSlug: `bulanan-${startIso.slice(0, 7)}`,
  };
}

function enumerateIsoDates(startIso: string, endIso: string): string[] {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  if ([sy, sm, sd, ey, em, ed].some(Number.isNaN)) return [];

  const cur = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  const out: string[] = [];
  while (cur <= end) {
    out.push(dateToIso(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

function buildScheduleOccurrencesForRange(
  bookings: ScheduleBooking[],
  startIso: string,
  endIso: string
): PeriodScheduleOccurrence[] {
  const periodDates = enumerateIsoDates(startIso, endIso);
  const schedules: PeriodScheduleOccurrence[] = [];

  for (const booking of bookings) {
    const categoryLabel: PeriodScheduleOccurrence['category'] =
      booking.scheduleType === 'regular'
        ? 'Regular'
        : booking.scheduleType === 'membership'
          ? 'Membership'
          : booking.scheduleType === 'free'
            ? 'Free Book'
            : 'Internal';
    const isInternal = booking.scheduleType === 'internal';
    const isFreeBook = booking.scheduleType === 'free';
    const isNoCharge = isInternal || isFreeBook;
    const isMembership = booking.scheduleType === 'membership';
    const discountStr = isNoCharge
      ? '-'
      : formatBookingDiscount(
          booking.discountType,
          booking.discountValue,
          booking.discountScope
        ) || '-';
    const discountNoteStr =
      isNoCharge || !booking.discountValue || booking.discountValue <= 0
        ? '-'
        : booking.discountNote?.trim() || '-';

    if (isMembership) {
      // Enumerate all active court-date sessions in booking.membershipMonth to allocate monthly total cleanly
      const monthPrefix = booking.membershipMonth || startIso.slice(0, 7);
      const [my, mm] = monthPrefix.split('-').map(Number);
      const allMonthDates =
        !Number.isNaN(my) && !Number.isNaN(mm)
          ? enumerateIsoDates(
              `${my}-${String(mm).padStart(2, '0')}-01`,
              dateToIso(new Date(my, mm, 0))
            )
          : periodDates;

      const monthSessions: { iso: string; court: string; slots: string[]; hours: number }[] = [];
      for (const iso of allMonthDates) {
        const weekday = getIndonesianWeekday(iso);
        if (
          booking.membershipMonth === iso.slice(0, 7) &&
          booking.membershipDays?.includes(weekday)
        ) {
          for (const court of booking.courts) {
            const slots = getBookingActiveSlotsForDateCourt(booking, iso, court);
            if (slots.length === 0) continue;
            const hours = computeSlotsDurationHours(slots);
            monthSessions.push({ iso, court, slots, hours });
          }
        }
      }

      const totalMonthHours = monthSessions.reduce((sum, s) => sum + s.hours, 0);
      const totalSessions = monthSessions.length;
      const inPeriodSet = new Set(periodDates);

      let allocatedSum = 0;
      monthSessions.forEach((sess, idx) => {
        const amt =
          totalSessions === 0 || booking.amount <= 0
            ? 0
            : idx === totalSessions - 1
              ? Math.max(0, booking.amount - allocatedSum)
              : totalMonthHours > 0
                ? Math.round((booking.amount * sess.hours) / totalMonthHours)
                : Math.round(booking.amount / totalSessions);
        allocatedSum += amt;

        if (!inPeriodSet.has(sess.iso)) return;

        schedules.push({
          playDate: sess.iso,
          category: categoryLabel,
          bookerName: booking.bookerName,
          clubName: booking.clubName.trim() || '-',
          courts: formatCourtDisplay(sess.court),
          timeSlots: formatMergedSlotsDot(sess.slots),
          durationHours: sess.hours,
          amount: amt,
          paymentMethod: booking.paymentMethod,
          paymentDate: booking.paymentDate || sess.iso,
          discount: discountStr,
          discountNote: discountNoteStr,
          notes: booking.notes?.trim() || '',
          isMembership: true,
          isFreeBook: false,
        });
      });
    } else if (booking.playDate >= startIso && booking.playDate <= endIso) {
      const courtSessions = booking.courts
        .map((court) => {
          const slots = getBookingActiveSlotsForDateCourt(
            booking,
            booking.playDate,
            court
          );
          const resolvedSlots = slots.length > 0 ? slots : booking.timeSlots;
          return {
            court,
            slots: resolvedSlots,
            hours: computeSlotsDurationHours(resolvedSlots),
          };
        })
        .filter((s) => s.slots.length > 0);

      const totalHours = courtSessions.reduce((sum, s) => sum + s.hours, 0);
      let allocated = 0;

      courtSessions.forEach((sess, idx) => {
        const amt =
          isNoCharge || booking.amount <= 0
            ? 0
            : idx === courtSessions.length - 1
              ? Math.max(0, booking.amount - allocated)
              : totalHours > 0
                ? Math.round((booking.amount * sess.hours) / totalHours)
                : Math.round(booking.amount / Math.max(1, courtSessions.length));
        allocated += amt;

        schedules.push({
          playDate: booking.playDate,
          category: categoryLabel,
          bookerName: booking.bookerName,
          clubName: booking.clubName.trim() || '-',
          courts: formatCourtDisplay(sess.court),
          timeSlots: formatMergedSlotsDot(sess.slots),
          durationHours: isFreeBook ? 0 : sess.hours,
          amount: isFreeBook ? 0 : amt,
          paymentMethod: isNoCharge ? '-' : booking.paymentMethod,
          paymentDate: isNoCharge ? '-' : booking.paymentDate || booking.playDate,
          discount: discountStr,
          discountNote: discountNoteStr,
          notes: booking.notes?.trim() || '',
          isMembership: false,
          isFreeBook,
        });
      });
    }
  }

  schedules.sort(
    (a, b) =>
      a.playDate.localeCompare(b.playDate) ||
      a.timeSlots.localeCompare(b.timeSlots) ||
      a.courts.localeCompare(b.courts)
  );

  return schedules;
}

export function prepareReportData(
  entries: SpilEntry[],
  bookings: ScheduleBooking[],
  rangeMode: ExportRangeMode,
  periodOffset: number
): PreparedReportData {
  const { startIso, endIso, rangeTitle, fileSlug } = getExportRangeBounds(
    rangeMode,
    periodOffset
  );

  const periodEntries = entries
    .filter((e) => e.date >= startIso && e.date <= endIso)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);

  let totalIncome = 0;
  let totalExpense = 0;
  for (const e of periodEntries) {
    if (e.type === 'income') totalIncome += e.amount;
    else totalExpense += e.amount;
  }

  const schedules = buildScheduleOccurrencesForRange(bookings, startIso, endIso);

  const prevBounds = getExportRangeBounds(rangeMode, periodOffset - 1);
  const prevSchedules = buildScheduleOccurrencesForRange(
    bookings,
    prevBounds.startIso,
    prevBounds.endIso
  );

  const summarizeSchedules = (list: PeriodScheduleOccurrence[]) => {
    let ayoCount = 0;
    let manualCount = 0;
    let ayoAmount = 0;
    let manualAmount = 0;
    let totalDurationHours = 0;
    for (const s of list) {
      totalDurationHours += s.durationHours;
      if (s.category === 'Internal' || s.category === 'Free Book') continue;
      if (isAyoMethod(s.paymentMethod)) {
        ayoCount += 1;
        ayoAmount += s.amount;
      } else {
        manualCount += 1;
        manualAmount += s.amount;
      }
    }
    return {
      ayoCount,
      manualCount,
      totalCount: ayoCount + manualCount,
      ayoAmount,
      manualAmount,
      totalAmount: ayoAmount + manualAmount,
      totalDurationHours: Math.round(totalDurationHours * 100) / 100,
    };
  };

  const currSummary = summarizeSchedules(schedules);
  const prevSummary = summarizeSchedules(prevSchedules);

  const reservationDeltaPct =
    prevSummary.totalCount > 0
      ? ((currSummary.totalCount - prevSummary.totalCount) / prevSummary.totalCount) *
        100
      : null;
  const revenueDeltaPct =
    prevSummary.totalAmount > 0
      ? ((currSummary.totalAmount - prevSummary.totalAmount) /
          prevSummary.totalAmount) *
        100
      : null;

  return {
    startIso,
    endIso,
    rangeTitle,
    fileSlug,
    entries: periodEntries,
    schedules,
    totalIncome,
    totalExpense,
    netBalance: totalIncome - totalExpense,
    champions: {
      ...currSummary,
      reservationDeltaPct,
      revenueDeltaPct,
    },
  };
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getMappedFieldValue(
  field: UploadedTableColumnKey,
  entry: SpilEntry | null,
  schedule: PeriodScheduleOccurrence | null,
  includeDiscountDetails: boolean
): string | number {
  if (entry) {
    switch (field) {
      case 'tx_date':
        return entry.date;
      case 'tx_type':
        return entry.type === 'income' ? 'Pemasukan' : 'Pengeluaran';
      case 'tx_title':
        return entry.title;
      case 'tx_category':
        return entry.category;
      case 'tx_location':
        return entry.location;
      case 'tx_pic':
        return entry.pic;
      case 'tx_method':
        return entry.method;
      case 'tx_amount':
        return entry.amount;
      case 'tx_income':
        return entry.type === 'income' ? entry.amount : 0;
      case 'tx_expense':
        return entry.type === 'expense' ? entry.amount : 0;
      case 'tx_notes':
        return entry.notes || '';
      default:
        return '';
    }
  }
  if (schedule) {
    switch (field) {
      case 'sch_playDate':
        return schedule.playDate;
      case 'sch_category':
        return schedule.category;
      case 'sch_bookerName':
        return schedule.bookerName;
      case 'sch_clubName':
        return schedule.clubName;
      case 'sch_courts':
        return schedule.courts;
      case 'sch_timeSlots':
        return schedule.timeSlots;
      case 'sch_paymentMethod':
        return schedule.paymentMethod;
      case 'sch_paymentDate':
        return schedule.paymentDate;
      case 'sch_discount':
        return includeDiscountDetails ? schedule.discount : '-';
      case 'sch_discountNote':
        return includeDiscountDetails ? schedule.discountNote : '-';
      default:
        return '';
    }
  }
  return '';
}

function getLockedMarginsMm(margins: UploadedTemplateMarginInfo | undefined): {
  left: number;
  right: number;
  top: number;
  bottom: number;
} | null {
  if (!margins) return null;
  const clamp = (inches: number, fallback: number): number => {
    if (!Number.isFinite(inches) || inches < 0) return fallback;
    return Math.min(45, Math.max(4, Math.round(inches * 25.4 * 10) / 10));
  };
  return {
    left: clamp(margins.left, 14),
    right: clamp(margins.right, 14),
    top: clamp(margins.top, 14),
    bottom: clamp(margins.bottom, 14),
  };
}

export function getUploadedTemplateForRange(
  tpl: ReportTemplateSettings | undefined,
  rangeMode: ExportRangeMode
): UploadedReportTemplate | null {
  if (!tpl) return null;
  const slot =
    rangeMode === 'weekly'
      ? tpl.weeklyUploadedTemplate
      : tpl.monthlyUploadedTemplate;
  if (slot !== undefined) return slot ?? null;
  return tpl.uploadedTemplate ?? null;
}

function formatDeltaPctLabel(
  pct: number | null,
  rangeMode: ExportRangeMode
): string {
  const unit = rangeMode === 'weekly' ? 'Minggu Lalu' : 'Bulan Lalu';
  if (pct === null || !Number.isFinite(pct)) return `+ 00,00% dari ${unit}`;
  const sign = pct >= 0 ? '+' : '-';
  const formatted = Math.abs(pct)
    .toFixed(2)
    .padStart(5, '0')
    .replace('.', ',');
  return `${sign} ${formatted}% dari ${unit}`;
}

interface ChampionsWeekGroup {
  startIso: string;
  endIso: string;
  dates: {
    playDate: string;
    dayName: string;
    dailyIncome: number;
    items: PeriodScheduleOccurrence[];
  }[];
  weekHours: number;
  weekIncome: number;
}

function groupSchedulesForChampionsReport(
  schedules: PeriodScheduleOccurrence[],
  rangeMode: ExportRangeMode,
  startIso: string,
  endIso: string
): ChampionsWeekGroup[] {
  const byDate = new Map<string, PeriodScheduleOccurrence[]>();
  for (const s of schedules) {
    const arr = byDate.get(s.playDate);
    if (arr) arr.push(s);
    else byDate.set(s.playDate, [s]);
  }
  const sortedDates = Array.from(byDate.keys()).sort((a, b) => a.localeCompare(b));
  if (sortedDates.length === 0) return [];

  if (rangeMode === 'weekly') {
    const dates = sortedDates.map((iso) => {
      const items = byDate.get(iso)!;
      return {
        playDate: iso,
        dayName: getIndonesianWeekday(iso),
        dailyIncome: items.reduce((sum, x) => sum + x.amount, 0),
        items,
      };
    });
    return [
      {
        startIso,
        endIso,
        dates,
        weekHours: schedules.reduce((sum, x) => sum + x.durationHours, 0),
        weekIncome: schedules.reduce((sum, x) => sum + x.amount, 0),
      },
    ];
  }

  // Monthly mode: split weeks at Sunday (getDay() === 0)
  const weeks: ChampionsWeekGroup[] = [];
  let curDates: ChampionsWeekGroup['dates'] = [];

  sortedDates.forEach((iso, idx) => {
    const items = byDate.get(iso)!;
    curDates.push({
      playDate: iso,
      dayName: getIndonesianWeekday(iso),
      dailyIncome: items.reduce((sum, x) => sum + x.amount, 0),
      items,
    });

    const [yy, mm, dd] = iso.split('-').map(Number);
    const dayOfWeek = new Date(yy, mm - 1, dd).getDay();
    const isSunday = dayOfWeek === 0;
    const isLast = idx === sortedDates.length - 1;

    if (isSunday || isLast) {
      const flat = curDates.flatMap((d) => d.items);
      weeks.push({
        startIso: curDates[0].playDate,
        endIso: curDates[curDates.length - 1].playDate,
        dates: curDates,
        weekHours: flat.reduce((sum, x) => sum + x.durationHours, 0),
        weekIncome: flat.reduce((sum, x) => sum + x.amount, 0),
      });
      curDates = [];
    }
  });

  return weeks;
}

function getChampionsPeriodHeading(
  rangeMode: ExportRangeMode,
  data: PreparedReportData
): string {
  const monthLabel = new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  })
    .format(
      new Date(
        Number(data.endIso.slice(0, 4)),
        Number(data.endIso.slice(5, 7)) - 1,
        1
      )
    )
    .toUpperCase();
  if (rangeMode === 'weekly') {
    return `PERIODE ${monthLabel} (${formatPeriodSpanIndonesian(data.startIso, data.endIso).toUpperCase()})`;
  }
  return `PERIODE ${monthLabel}`;
}

function exportReportAsCsv(
  data: PreparedReportData,
  venueName: string,
  rangeMode: ExportRangeMode,
  tpl: ReportTemplateSettings
): void {
  const rawUploaded = getUploadedTemplateForRange(tpl, rangeMode);
  const uploaded = rawUploaded?.enabled ? rawUploaded : null;
  const txMapping = uploaded?.tableMappings.find(
    (m) => m.section === 'transactions'
  );
  const schMapping = uploaded?.tableMappings.find(
    (m) => m.section === 'schedules'
  );

  // Use custom uploaded column mapping if enabled
  if (uploaded && (txMapping || schMapping)) {
    const rangeLabel = rangeMode === 'weekly' ? 'Mingguan' : 'Bulanan';
    const lines: (string | number)[][] = [
      [tpl.headerTitle || 'LAPORAN PEMAKAIAN DAN PENDAPATAN LAPANGAN'],
      ['Venue', venueName],
      ['Periode', `${rangeLabel} (${data.rangeTitle})`],
    ];
    if (tpl.includeTransactions && txMapping && txMapping.columns.length > 0) {
      lines.push([], ['TRANSAKSI KEUANGAN'], txMapping.columns.map((c) => c.headerText));
      for (const e of data.entries) {
        lines.push(
          txMapping.columns.map((c) =>
            getMappedFieldValue(c.field, e, null, tpl.includeDiscountDetails)
          )
        );
      }
    }
    if (tpl.includeSchedules && schMapping && schMapping.columns.length > 0) {
      lines.push([], ['JADWAL & RESERVASI LAPANGAN'], schMapping.columns.map((c) => c.headerText));
      for (const s of data.schedules) {
        lines.push(
          schMapping.columns.map((c) =>
            getMappedFieldValue(c.field, null, s, tpl.includeDiscountDetails)
          )
        );
      }
    }
    const csvContent =
      '\uFEFF' + lines.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `spil-report-${data.fileSlug}.csv`);
    return;
  }

  // Default Champions Badminton Hall Weekly/Monthly CSV layout
  const lines: (string | number)[][] = [
    [tpl.headerTitle || 'LAPORAN PEMAKAIAN DAN PENDAPATAN LAPANGAN'],
    [venueName.toUpperCase()],
    [getChampionsPeriodHeading(rangeMode, data)],
    [],
    [
      'NO',
      'HARI',
      'TANGGAL',
      'LAPANGAN',
      'NAMA KLUB',
      'NAMA PEMESAN',
      'JAM PEMAKAIAN',
      'DURASI SEWA',
      'TOTAL BAYAR',
      'INCOME',
      'TGL. BAYAR',
      'METODE PEMBAYARAN',
      'KETERANGAN PEMBAYARAN',
      'KETERANGAN',
    ],
  ];

  const weekGroups = groupSchedulesForChampionsReport(
    data.schedules,
    rangeMode,
    data.startIso,
    data.endIso
  );

  if (weekGroups.length === 0) {
    lines.push(['-', '-', '-', '-', '-', 'Tidak ada data pemesanan pada periode ini']);
  } else {
    for (const wk of weekGroups) {
      for (const dayGroup of wk.dates) {
        dayGroup.items.forEach((item, idx) => {
          lines.push([
            `${String(idx + 1).padStart(2, '0')}.`,
            idx === 0 ? dayGroup.dayName : '',
            idx === 0 ? formatDateSlash(dayGroup.playDate) : '',
            item.courts,
            item.clubName,
            item.bookerName,
            item.timeSlots,
            item.isFreeBook ? '-' : formatDurationLabel(item.durationHours),
            item.isFreeBook ? 'Rp. -' : item.amount,
            idx === 0 ? dayGroup.dailyIncome : '',
            item.paymentDate !== '-' ? formatDateSlash(item.paymentDate) : '-',
            item.paymentMethod,
            item.isMembership
              ? 'Membership'
              : item.isFreeBook
                ? 'Free Book'
                : '',
            item.notes,
          ]);
        });
      }
      lines.push([
        `Total Pemakaian dan Pendapatan Lapangan Periode ${formatPeriodSpanIndonesian(wk.startIso, wk.endIso)}`,
        '',
        '',
        '',
        '',
        '',
        '',
        formatDurationLabel(wk.weekHours),
        '',
        wk.weekIncome,
      ]);
    }
    if (rangeMode === 'monthly') {
      lines.push([
        `Total Pemakaian dan Pendapatan Lapangan Periode ${data.rangeTitle}`,
        '',
        '',
        '',
        '',
        '',
        '',
        formatDurationLabel(data.champions.totalDurationHours),
        '',
        data.champions.totalAmount,
      ]);
    }
  }

  lines.push(
    [],
    ['1. Jumlah Reservasi', '', '', '2. Total Pendapatan'],
    ['Via AYO Indonesia', data.champions.ayoCount, '', 'Via AYO Indonesia', data.champions.ayoAmount],
    ['Via Manual Book', data.champions.manualCount, '', 'Via Manual Book', data.champions.manualAmount],
    ['Total', data.champions.totalCount, '', 'Total', data.champions.totalAmount],
    [
      formatDeltaPctLabel(data.champions.reservationDeltaPct, rangeMode),
      '',
      '',
      formatDeltaPctLabel(data.champions.revenueDeltaPct, rangeMode),
    ]
  );

  const csvContent =
    '\uFEFF' + lines.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `spil-report-${data.fileSlug}.csv`);
}

function writeCellPreservingFormatAndFormula(
  sheet: XLSX.WorkSheet,
  cellRef: string,
  value: string | number
): boolean {
  const existing = sheet[cellRef] as XLSX.CellObject | undefined;
  // Never overwrite any existing formula cell
  if (existing?.f) return false;

  const isNumber = typeof value === 'number' && Number.isFinite(value);
  const nextCell: XLSX.CellObject = {
    ...(existing ?? {}),
    t: isNumber ? 'n' : 's',
    v: value,
  };
  delete nextCell.w;
  sheet[cellRef] = nextCell;

  // Safely expand !ref without altering !margins, !cols, !rows, or !merges
  const decoded = XLSX.utils.decode_cell(cellRef);
  const currentRef = sheet['!ref'];
  if (currentRef) {
    const range = XLSX.utils.decode_range(currentRef);
    let changed = false;
    if (decoded.r < range.s.r) {
      range.s.r = decoded.r;
      changed = true;
    }
    if (decoded.c < range.s.c) {
      range.s.c = decoded.c;
      changed = true;
    }
    if (decoded.r > range.e.r) {
      range.e.r = decoded.r;
      changed = true;
    }
    if (decoded.c > range.e.c) {
      range.e.c = decoded.c;
      changed = true;
    }
    if (changed) {
      sheet['!ref'] = XLSX.utils.encode_range(range);
    }
  } else {
    sheet['!ref'] = `${cellRef}:${cellRef}`;
  }
  return true;
}

function exportReportUsingUploadedExcelTemplate(
  data: PreparedReportData,
  venueName: string,
  rangeMode: ExportRangeMode,
  tpl: ReportTemplateSettings
): void {
  const uploaded = getUploadedTemplateForRange(tpl, rangeMode);
  if (!uploaded?.workbookBase64) return;

  const wb = XLSX.read(uploaded.workbookBase64, {
    type: 'base64',
    cellFormula: true,
    cellNF: true,
    cellStyles: true,
    bookVBA: true,
  });

  const rangeLabel = rangeMode === 'weekly' ? 'Mingguan' : 'Bulanan';
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());

  const tokenTextMap: Record<string, string | number> = {
    '{{judul}}': tpl.headerTitle || 'SPIL — Laporan Keuangan & Jadwal',
    '{{subjudul}}': tpl.subHeaderText || '',
    '{{alamat}}': tpl.venueAddress || '',
    '{{venue}}': venueName,
    '{{nama_venue}}': venueName,
    '{{periode}}': data.rangeTitle,
    '{{rentang}}': data.rangeTitle,
    '{{tipe_periode}}': rangeLabel,
    '{{tanggal_cetak}}': printedAt,
    '{{catatan}}': tpl.footerNote || '',
    '{{total_pemasukan}}': data.totalIncome,
    '{{pemasukan}}': data.totalIncome,
    '{{total_pengeluaran}}': data.totalExpense,
    '{{pengeluaran}}': data.totalExpense,
    '{{saldo_bersih}}': data.netBalance,
    '{{saldo}}': data.netBalance,
    '{{jumlah_transaksi}}': data.entries.length,
    '{{jumlah_jadwal}}': data.schedules.length,
  };

  // 1. Replace {{...}} placeholders across all sheets without touching formulas, margins, col widths, or row heights
  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet || !sheet['!ref']) continue;
    const range = XLSX.utils.decode_range(sheet['!ref']);
    for (let r = range.s.r; r <= range.e.r; r++) {
      for (let c = range.s.c; c <= range.e.c; c++) {
        const ref = XLSX.utils.encode_cell({ r, c });
        const cell = sheet[ref] as XLSX.CellObject | undefined;
        if (!cell || cell.f || cell.t !== 's' || typeof cell.v !== 'string') {
          continue;
        }
        const trimmed = cell.v.trim();
        const lowerTrimmed = trimmed.toLowerCase();
        if (lowerTrimmed in tokenTextMap) {
          writeCellPreservingFormatAndFormula(
            sheet,
            ref,
            tokenTextMap[lowerTrimmed]
          );
          continue;
        }
        let replaced = cell.v;
        let didReplace = false;
        for (const [token, val] of Object.entries(tokenTextMap)) {
          const regex = new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
          if (regex.test(replaced)) {
            replaced = replaced.replace(regex, String(val));
            didReplace = true;
          }
        }
        if (didReplace) {
          writeCellPreservingFormatAndFormula(sheet, ref, replaced);
        }
      }
    }
  }

  // 2. Populate configured summary bindings on target sheet (never overwriting formulas)
  const targetSheetName = wb.Sheets[uploaded.targetSheetName]
    ? uploaded.targetSheetName
    : wb.SheetNames[0];
  const targetSheet = wb.Sheets[targetSheetName];
  if (targetSheet) {
    const { summaryBindings } = uploaded;
    const validCell = (ref: string): string =>
      /^[A-Z]{1,3}[1-9]\d{0,5}$/.test(ref.trim().toUpperCase())
        ? ref.trim().toUpperCase()
        : '';

    const venueRef = validCell(summaryBindings.venueNameCell);
    const periodRef = validCell(summaryBindings.periodRangeCell);
    const incRef = validCell(summaryBindings.totalIncomeCell);
    const expRef = validCell(summaryBindings.totalExpenseCell);
    const netRef = validCell(summaryBindings.netBalanceCell);

    if (venueRef) {
      writeCellPreservingFormatAndFormula(targetSheet, venueRef, venueName);
    }
    if (periodRef) {
      writeCellPreservingFormatAndFormula(
        targetSheet,
        periodRef,
        `${rangeLabel}: ${data.rangeTitle}`
      );
    }
    if (tpl.includeSummaryCards) {
      if (incRef) {
        writeCellPreservingFormatAndFormula(
          targetSheet,
          incRef,
          data.totalIncome
        );
      }
      if (expRef) {
        writeCellPreservingFormatAndFormula(
          targetSheet,
          expRef,
          data.totalExpense
        );
      }
      if (netRef) {
        writeCellPreservingFormatAndFormula(
          targetSheet,
          netRef,
          data.netBalance
        );
      }
    }
  }

  // 3. Populate detected data tables (respecting dataStartRow, dataEndRow when locked, and never touching formula cells)
  for (const mapping of uploaded.tableMappings) {
    if (mapping.section === 'transactions' && !tpl.includeTransactions) continue;
    if (mapping.section === 'schedules' && !tpl.includeSchedules) continue;

    const sheet = wb.Sheets[mapping.sheetName];
    if (!sheet || mapping.columns.length === 0) continue;

    const startRow0 = Math.max(0, mapping.dataStartRow - 1);
    const rowsData =
      mapping.section === 'transactions' ? data.entries : data.schedules;

    const maxRowsByTemplate =
      uploaded.lockOriginalLayout &&
      mapping.dataEndRow &&
      mapping.dataEndRow >= mapping.dataStartRow
        ? mapping.dataEndRow - mapping.dataStartRow + 1
        : rowsData.length;

    const writeCount = Math.min(rowsData.length, maxRowsByTemplate);

    for (let i = 0; i < writeCount; i++) {
      const r0 = startRow0 + i;
      // If any mapped cell on this row contains a formula, stop before overwriting formulas
      const rowHasFormula = mapping.columns.some((col) => {
        const ref = XLSX.utils.encode_cell({ r: r0, c: col.colIndex });
        return Boolean((sheet[ref] as XLSX.CellObject | undefined)?.f);
      });
      if (rowHasFormula) break;

      for (const col of mapping.columns) {
        const ref = XLSX.utils.encode_cell({ r: r0, c: col.colIndex });
        const val =
          mapping.section === 'transactions'
            ? getMappedFieldValue(
                col.field,
                data.entries[i],
                null,
                tpl.includeDiscountDetails
              )
            : getMappedFieldValue(
                col.field,
                null,
                data.schedules[i],
                tpl.includeDiscountDetails
              );
        writeCellPreservingFormatAndFormula(sheet, ref, val);
      }
    }
  }

  const arrayBuffer = XLSX.write(wb, {
    bookType: 'xlsx',
    type: 'array',
    cellStyles: true,
  });
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, `spil-report-${data.fileSlug}.xlsx`);
}

function exportReportAsExcel(
  data: PreparedReportData,
  venueName: string,
  rangeMode: ExportRangeMode,
  tpl: ReportTemplateSettings,
  preparedByName?: string
): void {
  const uploaded = getUploadedTemplateForRange(tpl, rangeMode);
  if (uploaded?.enabled && uploaded.workbookBase64) {
    exportReportUsingUploadedExcelTemplate(data, venueName, rangeMode, tpl);
    return;
  }

  const wb = XLSX.utils.book_new();
  const sheetRows: (string | number)[][] = [
    [tpl.headerTitle || 'LAPORAN PEMAKAIAN DAN PENDAPATAN LAPANGAN'],
    [venueName.toUpperCase()],
    [getChampionsPeriodHeading(rangeMode, data)],
    [],
    [
      'NO',
      'HARI',
      'TANGGAL',
      'LAPANGAN',
      'DATA PEMESANAN',
      '',
      'JAM PEMAKAIAN',
      'DURASI SEWA',
      'TOTAL BAYAR',
      'INCOME',
      'DETAIL PEMBAYARAN',
      '',
      '',
      'KETERANGAN',
    ],
    [
      '',
      '',
      '',
      '',
      'NAMA KLUB',
      'NAMA PEMESAN',
      '',
      '',
      '',
      '',
      'TGL. BAYAR',
      'METODE PEMBAYARAN',
      'KETERANGAN',
      '',
    ],
  ];

  const merges: XLSX.Range[] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 13 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 13 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 13 } },
    { s: { r: 4, c: 0 }, e: { r: 5, c: 0 } },
    { s: { r: 4, c: 1 }, e: { r: 5, c: 1 } },
    { s: { r: 4, c: 2 }, e: { r: 5, c: 2 } },
    { s: { r: 4, c: 3 }, e: { r: 5, c: 3 } },
    { s: { r: 4, c: 4 }, e: { r: 4, c: 5 } },
    { s: { r: 4, c: 6 }, e: { r: 5, c: 6 } },
    { s: { r: 4, c: 7 }, e: { r: 5, c: 7 } },
    { s: { r: 4, c: 8 }, e: { r: 5, c: 8 } },
    { s: { r: 4, c: 9 }, e: { r: 5, c: 9 } },
    { s: { r: 4, c: 10 }, e: { r: 4, c: 12 } },
    { s: { r: 4, c: 13 }, e: { r: 5, c: 13 } },
  ];

  const weekGroups = groupSchedulesForChampionsReport(
    data.schedules,
    rangeMode,
    data.startIso,
    data.endIso
  );

  if (weekGroups.length === 0) {
    const emptyIdx = sheetRows.length;
    sheetRows.push(['-', '-', '-', '-', '-', 'Tidak ada data pemesanan pada periode ini']);
    merges.push({ s: { r: emptyIdx, c: 5 }, e: { r: emptyIdx, c: 13 } });
  } else {
    for (const wk of weekGroups) {
      for (const dayGroup of wk.dates) {
        const groupStartRow = sheetRows.length;
        dayGroup.items.forEach((item, idx) => {
          sheetRows.push([
            `${String(idx + 1).padStart(2, '0')}.`,
            idx === 0 ? dayGroup.dayName : '',
            idx === 0 ? formatDateSlash(dayGroup.playDate) : '',
            item.courts,
            item.clubName,
            item.bookerName,
            item.timeSlots,
            item.isFreeBook ? '-' : formatDurationLabel(item.durationHours),
            item.isFreeBook ? 'Rp. -' : item.amount,
            idx === 0 ? dayGroup.dailyIncome : '',
            item.paymentDate !== '-' ? formatDateSlash(item.paymentDate) : '-',
            item.paymentMethod,
            item.isMembership
              ? 'Membership'
              : item.isFreeBook
                ? 'Free Book'
                : '',
            item.notes,
          ]);
        });
        const groupEndRow = sheetRows.length - 1;
        if (groupEndRow > groupStartRow) {
          merges.push(
            { s: { r: groupStartRow, c: 1 }, e: { r: groupEndRow, c: 1 } },
            { s: { r: groupStartRow, c: 2 }, e: { r: groupEndRow, c: 2 } },
            { s: { r: groupStartRow, c: 9 }, e: { r: groupEndRow, c: 9 } }
          );
        }
      }

      const subIdx = sheetRows.length;
      sheetRows.push([
        `Total Pemakaian dan Pendapatan Lapangan Periode ${formatPeriodSpanIndonesian(wk.startIso, wk.endIso)}`,
        '',
        '',
        '',
        '',
        '',
        '',
        formatDurationLabel(wk.weekHours),
        '',
        wk.weekIncome,
        '',
        '',
        '',
        '',
      ]);
      merges.push(
        { s: { r: subIdx, c: 0 }, e: { r: subIdx, c: 6 } },
        { s: { r: subIdx, c: 10 }, e: { r: subIdx, c: 13 } }
      );
    }

    if (rangeMode === 'monthly') {
      const grandIdx = sheetRows.length;
      sheetRows.push([
        `Total Pemakaian dan Pendapatan Lapangan Periode ${data.rangeTitle}`,
        '',
        '',
        '',
        '',
        '',
        '',
        formatDurationLabel(data.champions.totalDurationHours),
        '',
        data.champions.totalAmount,
        '',
        '',
        '',
        '',
      ]);
      merges.push(
        { s: { r: grandIdx, c: 0 }, e: { r: grandIdx, c: 6 } },
        { s: { r: grandIdx, c: 10 }, e: { r: grandIdx, c: 13 } }
      );
    }
  }

  const cityName = extractCityName(tpl.venueAddress);
  const signerName =
    preparedByName?.trim() || tpl.signatureLeftLabel || 'Admin Operasional';

  sheetRows.push(
    [],
    ['1. Jumlah Reservasi', '', '', '2. Total Pendapatan'],
    [
      'Via AYO Indonesia',
      '',
      data.champions.ayoCount,
      'Rp.',
      data.champions.ayoAmount,
      '',
      '',
      '',
      '',
      '',
      '',
      `${cityName}, ${formatLongDateIndonesian(data.endIso)}`,
    ],
    [
      'Via Manual Book',
      '',
      data.champions.manualCount,
      'Rp.',
      data.champions.manualAmount,
      '',
      '',
      '',
      '',
      '',
      '',
      'Dibuat Oleh,',
    ],
    ['Total', '', data.champions.totalCount, 'Rp.', data.champions.totalAmount],
    [
      formatDeltaPctLabel(data.champions.reservationDeltaPct, rangeMode),
      '',
      '',
      formatDeltaPctLabel(data.champions.revenueDeltaPct, rangeMode),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      signerName,
    ]
  );

  const mainSheet = XLSX.utils.aoa_to_sheet(sheetRows);
  mainSheet['!merges'] = merges;
  mainSheet['!cols'] = [
    { wch: 5 },
    { wch: 9 },
    { wch: 12 },
    { wch: 13 },
    { wch: 20 },
    { wch: 24 },
    { wch: 15 },
    { wch: 11 },
    { wch: 15 },
    { wch: 16 },
    { wch: 12 },
    { wch: 19 },
    { wch: 15 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, mainSheet, 'Laporan Lapangan');

  if (tpl.includeTransactions && data.entries.length > 0) {
    const entryHeaders = [
      'Tanggal',
      'Tipe',
      'Keterangan',
      'Kategori',
      'Lokasi',
      'Petugas',
      'Metode',
      'Nominal (IDR)',
      'Catatan',
    ];
    const entryRows = data.entries.map((e) => [
      e.date,
      e.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      e.title,
      e.category,
      e.location,
      e.pic,
      e.method,
      e.amount,
      e.notes,
    ]);
    const entrySheet = XLSX.utils.aoa_to_sheet([entryHeaders, ...entryRows]);
    entrySheet['!cols'] = [
      { wch: 13 },
      { wch: 14 },
      { wch: 32 },
      { wch: 22 },
      { wch: 18 },
      { wch: 18 },
      { wch: 12 },
      { wch: 16 },
      { wch: 28 },
    ];
    XLSX.utils.book_append_sheet(wb, entrySheet, 'Transaksi Keuangan');
  }

  const arrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, `spil-report-${data.fileSlug}.xlsx`);
}

function exportReportAsPdf(
  data: PreparedReportData,
  venueName: string,
  config: ExportReportConfig,
  tpl: ReportTemplateSettings,
  preparedByName?: string
): void {
  const paper = PAPER_DIMENSIONS_MM[config.paperSize];
  const isLandscape = config.orientation === 'landscape';
  const formatDims: [number, number] = [paper.width, paper.height];

  const doc = new jsPDF({
    orientation: config.orientation,
    unit: 'mm',
    format: formatDims,
  });

  const pageWidth = isLandscape ? paper.height : paper.width;
  const pageHeight = isLandscape ? paper.width : paper.height;
  const fallbackMargin = config.paperSize === 'a5' ? 7 : 9;
  const uploadedForRange = getUploadedTemplateForRange(tpl, config.rangeMode);
  const lockedMargins =
    uploadedForRange?.enabled && uploadedForRange.lockOriginalLayout
      ? getLockedMarginsMm(uploadedForRange.margins)
      : null;
  const marginLeft = lockedMargins ? lockedMargins.left : fallbackMargin;
  const marginRight = lockedMargins ? lockedMargins.right : fallbackMargin;
  const marginTop = lockedMargins ? lockedMargins.top : fallbackMargin;
  const marginBottom = lockedMargins ? lockedMargins.bottom : fallbackMargin;
  const contentWidth = Math.max(80, pageWidth - marginLeft - marginRight);
  const centerX = pageWidth / 2;

  // Centered 3-line Title Header matching Champions Badminton Hall reference
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(config.paperSize === 'a5' ? 7.5 : 8.5);
  doc.text(
    (tpl.headerTitle || 'LAPORAN PEMAKAIAN DAN PENDAPATAN LAPANGAN').toUpperCase(),
    centerX,
    marginTop + 4,
    { align: 'center' }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(config.paperSize === 'a5' ? 12.5 : 15);
  doc.text(venueName.toUpperCase(), centerX, marginTop + 10.5, {
    align: 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(config.paperSize === 'a5' ? 7.5 : 8.5);
  doc.text(
    getChampionsPeriodHeading(config.rangeMode, data),
    centerX,
    marginTop + 15.5,
    { align: 'center' }
  );

  const docWithAutoTable = doc as jsPDF & {
    lastAutoTable?: { finalY?: number };
  };

  let nextY = marginTop + 19;

  // Build Champions 14-column table
  const weekGroups = groupSchedulesForChampionsReport(
    data.schedules,
    config.rangeMode,
    data.startIso,
    data.endIso
  );

  type TableCellDef =
    | string
    | {
        content: string;
        rowSpan?: number;
        colSpan?: number;
        styles?: Record<string, unknown>;
      };

  const headRows: TableCellDef[][] = [
    [
      { content: 'NO', rowSpan: 2 },
      { content: 'HARI', rowSpan: 2 },
      { content: 'TANGGAL', rowSpan: 2 },
      { content: 'LAPANGAN', rowSpan: 2 },
      { content: 'DATA PEMESANAN', colSpan: 2 },
      { content: 'JAM PEMAKAIAN', rowSpan: 2 },
      { content: 'DURASI\nSEWA', rowSpan: 2 },
      { content: 'TOTAL BAYAR', rowSpan: 2 },
      { content: 'INCOME', rowSpan: 2 },
      { content: 'DETAIL PEMBAYARAN', colSpan: 3 },
      { content: 'KETERANGAN', rowSpan: 2 },
    ],
    [
      { content: 'NAMA KLUB' },
      { content: 'NAMA PEMESAN' },
      { content: 'TGL. BAYAR' },
      { content: 'METODE PEMBAYARAN' },
      { content: 'KETERANGAN' },
    ],
  ];

  const bodyRows: TableCellDef[][] = [];

  if (weekGroups.length === 0) {
    bodyRows.push([
      {
        content: 'Tidak ada data pemakaian & pendapatan lapangan pada periode ini.',
        colSpan: 14,
        styles: { halign: 'center', textColor: [100, 116, 139] },
      },
    ]);
  } else {
    const yellowFill = [255, 255, 0];
    const freeBookFill = hexToRgbTuple(
      tpl.freeBookHighlightColor,
      [254, 226, 226]
    );
    const subtotalFill = [226, 232, 240];

    for (const wk of weekGroups) {
      for (const dayGroup of wk.dates) {
        const span = dayGroup.items.length;

        dayGroup.items.forEach((item, idx) => {
          const rowFill = item.isFreeBook
            ? freeBookFill
            : item.isMembership
              ? yellowFill
              : [255, 255, 255];
          const row: TableCellDef[] = [];

          row.push({
            content: `${String(idx + 1).padStart(2, '0')}.`,
            styles: { halign: 'center', fillColor: rowFill },
          });

          if (idx === 0) {
            row.push({
              content: dayGroup.dayName,
              rowSpan: span,
              styles: {
                halign: 'center',
                valign: 'middle',
                fillColor: [255, 255, 255],
              },
            });
            row.push({
              content: formatDateSlash(dayGroup.playDate),
              rowSpan: span,
              styles: {
                halign: 'center',
                valign: 'middle',
                fillColor: [255, 255, 255],
              },
            });
          }

          row.push(
            {
              content: item.courts,
              styles: { halign: 'left', fillColor: rowFill },
            },
            {
              content: item.clubName,
              styles: { halign: 'left', fillColor: rowFill },
            },
            {
              content: item.bookerName,
              styles: { halign: 'left', fillColor: rowFill },
            },
            {
              content: item.timeSlots,
              styles: { halign: 'center', fillColor: rowFill },
            },
            {
              content: item.isFreeBook
                ? '-'
                : formatDurationLabel(item.durationHours),
              styles: { halign: 'center', fillColor: rowFill },
            },
            {
              content: item.isFreeBook ? 'Rp. -' : formatRpDot(item.amount),
              styles: { halign: 'right', fillColor: rowFill },
            }
          );

          if (idx === 0) {
            row.push({
              content: formatRpDot(dayGroup.dailyIncome),
              rowSpan: span,
              styles: {
                halign: 'right',
                valign: 'middle',
                fillColor: [255, 255, 255],
              },
            });
          }

          row.push(
            {
              content:
                item.paymentDate !== '-'
                  ? formatDateSlash(item.paymentDate)
                  : '-',
              styles: { halign: 'center', fillColor: rowFill },
            },
            {
              content: item.paymentMethod,
              styles: { halign: 'left', fillColor: rowFill },
            },
            {
              content: item.isMembership
                ? 'Membership'
                : item.isFreeBook
                  ? 'Free Book'
                  : '',
              styles: { halign: 'left', fillColor: rowFill },
            },
            {
              content: item.notes,
              styles: { halign: 'left', fillColor: rowFill },
            }
          );

          bodyRows.push(row);
        });
      }

      // Weekly subtotal row (shown both at end of Weekly report and after each Sunday in Monthly report)
      bodyRows.push([
        {
          content: `Total Pemakaian dan Pendapatan Lapangan Periode ${formatPeriodSpanIndonesian(wk.startIso, wk.endIso)}`,
          colSpan: 7,
          styles: {
            halign: 'center',
            fontStyle: 'bolditalic',
            fillColor: subtotalFill,
          },
        },
        {
          content: formatDurationLabel(wk.weekHours),
          styles: {
            halign: 'center',
            fontStyle: 'bold',
            fillColor: subtotalFill,
          },
        },
        {
          content: '',
          styles: { fillColor: subtotalFill },
        },
        {
          content: formatRpDot(wk.weekIncome),
          styles: {
            halign: 'right',
            fontStyle: 'bold',
            fillColor: subtotalFill,
          },
        },
        {
          content: '',
          colSpan: 4,
          styles: { fillColor: subtotalFill },
        },
      ]);
    }

    // Monthly grand total row
    if (config.rangeMode === 'monthly') {
      bodyRows.push([
        {
          content: `Total Pemakaian dan Pendapatan Lapangan Periode ${data.rangeTitle}`,
          colSpan: 7,
          styles: {
            halign: 'center',
            fontStyle: 'bolditalic',
            fillColor: [226, 232, 240],
          },
        },
        {
          content: formatDurationLabel(data.champions.totalDurationHours),
          styles: {
            halign: 'center',
            fontStyle: 'bold',
            fillColor: [226, 232, 240],
          },
        },
        {
          content: '',
          styles: { fillColor: [226, 232, 240] },
        },
        {
          content: formatRpDot(data.champions.totalAmount),
          styles: {
            halign: 'right',
            fontStyle: 'bold',
            fillColor: [226, 232, 240],
          },
        },
        {
          content: '',
          colSpan: 4,
          styles: { fillColor: [226, 232, 240] },
        },
      ]);
    }
  }

  // Scale column widths dynamically to fit contentWidth smoothly across A4/F4/Letter/A5 & Portrait/Landscape
  const weightMap = [
    7, // NO
    11, // HARI
    16.5, // TANGGAL
    18.5, // LAPANGAN
    24, // NAMA KLUB
    31, // NAMA PEMESAN
    18.5, // JAM PEMAKAIAN
    13.5, // DURASI SEWA
    19, // TOTAL BAYAR
    20, // INCOME
    16.5, // TGL BAYAR
    26, // METODE PEMBAYARAN
    19, // KETERANGAN PAYMENT
    22, // KETERANGAN OUTER
  ];
  const weightSum = weightMap.reduce((a, b) => a + b, 0);
  const columnStyles: Record<number, { cellWidth: number }> = {};
  weightMap.forEach((w, idx) => {
    columnStyles[idx] = { cellWidth: (contentWidth * w) / weightSum };
  });

  const baseFontSize = isLandscape
    ? config.paperSize === 'a5'
      ? 5.2
      : 6.4
    : config.paperSize === 'a5'
      ? 4.4
      : 5.1;

  autoTable(doc, {
    startY: nextY,
    margin: {
      left: marginLeft,
      right: marginRight,
      top: marginTop,
      bottom: marginBottom + 4,
    },
    head: headRows,
    body: bodyRows,
    theme: 'grid',
    styles: {
      fontSize: baseFontSize,
      cellPadding: isLandscape ? 1.15 : 0.85,
      textColor: [15, 23, 42],
      lineColor: [30, 41, 59],
      lineWidth: 0.2,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [0, 159, 227],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle',
      lineColor: [30, 41, 59],
      lineWidth: 0.22,
    },
    columnStyles,
  });

  nextY = (docWithAutoTable.lastAutoTable?.finalY ?? nextY + 20) + 6;

  // Check space for Bottom Summary (1. Jumlah Reservasi & 2. Total Pendapatan) + Signature
  const summaryNeededH = 34;
  if (nextY + summaryNeededH > pageHeight - marginBottom) {
    doc.addPage();
    nextY = marginTop + 6;
  }

  const leftColX = marginLeft + 2;
  const revColX = marginLeft + Math.min(62, contentWidth * 0.25);
  const summaryFont = config.paperSize === 'a5' ? 6.5 : 7.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(summaryFont);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Jumlah Reservasi', leftColX, nextY);
  doc.text('2. Total Pendapatan', revColX, nextY);

  const row1Y = nextY + 5.5;
  const row2Y = row1Y + 4.5;
  const row3Y = row2Y + 5.5;
  const row4Y = row3Y + 5.5;

  doc.setFont('helvetica', 'bold');
  doc.text('Via AYO Indonesia', leftColX, row1Y);
  doc.text(':', leftColX + 27, row1Y);
  doc.text(String(data.champions.ayoCount), leftColX + 38, row1Y, {
    align: 'right',
  });
  doc.text(formatRpDot(data.champions.ayoAmount), revColX + 28, row1Y, {
    align: 'right',
  });

  doc.text('Via Manual Book', leftColX, row2Y);
  doc.text(':', leftColX + 27, row2Y);
  doc.text(String(data.champions.manualCount), leftColX + 38, row2Y, {
    align: 'right',
  });
  doc.text(formatRpDot(data.champions.manualAmount), revColX + 28, row2Y, {
    align: 'right',
  });

  // Total rule
  doc.setDrawColor(71, 85, 105);
  doc.setLineWidth(0.25);
  doc.line(leftColX, row2Y + 1.8, leftColX + 40, row2Y + 1.8);
  doc.line(revColX, row2Y + 1.8, revColX + 29, row2Y + 1.8);

  doc.text('Total', leftColX, row3Y);
  doc.text(':', leftColX + 27, row3Y);
  doc.text(String(data.champions.totalCount), leftColX + 38, row3Y, {
    align: 'right',
  });
  doc.text(formatRpDot(data.champions.totalAmount), revColX + 28, row3Y, {
    align: 'right',
  });

  // Comparison delta vs previous period
  const resDelta = data.champions.reservationDeltaPct;
  const revDelta = data.champions.revenueDeltaPct;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(summaryFont - 0.5);
  doc.setTextColor(
    resDelta === null || resDelta >= 0 ? 22 : 185,
    resDelta === null || resDelta >= 0 ? 101 : 28,
    resDelta === null || resDelta >= 0 ? 52 : 28
  );
  doc.text(
    formatDeltaPctLabel(resDelta, config.rangeMode),
    leftColX + 6,
    row4Y
  );
  doc.setTextColor(
    revDelta === null || revDelta >= 0 ? 22 : 185,
    revDelta === null || revDelta >= 0 ? 101 : 28,
    revDelta === null || revDelta >= 0 ? 52 : 28
  );
  doc.text(formatDeltaPctLabel(revDelta, config.rangeMode), revColX, row4Y);

  // Right-aligned Signature Block matching Champions reference
  if (tpl.showSignatures) {
    const sigCenterX = pageWidth - marginRight - 36;
    const cityName = extractCityName(tpl.venueAddress);
    const signerName =
      preparedByName?.trim() || tpl.signatureLeftLabel || 'Admin Operasional';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(summaryFont);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `${cityName}, ${formatLongDateIndonesian(data.endIso)}`,
      sigCenterX,
      row1Y,
      { align: 'center' }
    );
    doc.text(tpl.signatureRightLabel || 'Dibuat Oleh,', sigCenterX, row2Y, {
      align: 'center',
    });
    doc.setFont('helvetica', 'normal');
    doc.text(signerName, sigCenterX, row4Y + 8, { align: 'center' });
  }

  // Optional non-booking financial transactions appendix when enabled & has expenses
  const nonScheduleExpenses = data.entries.filter((e) => e.type === 'expense');
  if (tpl.includeTransactions && nonScheduleExpenses.length > 0) {
    let txStartY = nextY + 34;
    if (txStartY > pageHeight - marginBottom - 24) {
      doc.addPage();
      txStartY = marginTop + 8;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Catatan Pengeluaran Operasional (${nonScheduleExpenses.length})`,
      marginLeft,
      txStartY
    );
    autoTable(doc, {
      startY: txStartY + 2.5,
      margin: {
        left: marginLeft,
        right: marginRight,
        top: marginTop,
        bottom: marginBottom + 4,
      },
      head: [['Tanggal', 'Keterangan', 'Kategori', 'Metode', 'Nominal']],
      body: nonScheduleExpenses.map((e) => [
        formatDateSlash(e.date),
        e.title,
        e.category,
        e.method,
        formatRpDot(e.amount),
      ]),
      styles: { fontSize: 7, cellPadding: 1.8, textColor: [30, 41, 59] },
      headStyles: {
        fillColor: [0, 159, 227],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
      },
    });
  }

  // Footer page numbers
  const totalPages = doc.getNumberOfPages();
  const footerY = pageHeight - Math.max(4, Math.min(10, marginBottom * 0.45));
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    if (tpl.footerNote.trim()) {
      doc.text(tpl.footerNote.trim(), marginLeft, footerY);
    }
    doc.text(
      `Halaman ${i} dari ${totalPages}`,
      pageWidth - marginRight,
      footerY,
      { align: 'right' }
    );
  }

  doc.save(`spil-report-${data.fileSlug}-${config.paperSize}.pdf`);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

async function exportReportAsPng(
  data: PreparedReportData,
  venueName: string,
  config: ExportReportConfig,
  tpl: ReportTemplateSettings,
  preparedByName?: string
): Promise<void> {
  const paper = PAPER_DIMENSIONS_MM[config.paperSize];
  const isLandscape = config.orientation === 'landscape';
  const widthMm = isLandscape ? paper.height : paper.width;
  const heightMm = isLandscape ? paper.width : paper.height;

  const pxPerMm = config.paperSize === 'a5' ? 7 : 6;
  const width = Math.round(widthMm * pxPerMm);
  const height = Math.round(heightMm * pxPerMm);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const uploadedForRange = getUploadedTemplateForRange(tpl, config.rangeMode);
  const lockedMargins =
    uploadedForRange?.enabled && uploadedForRange.lockOriginalLayout
      ? getLockedMarginsMm(uploadedForRange.margins)
      : null;
  const pad = lockedMargins
    ? Math.round(lockedMargins.left * pxPerMm)
    : Math.round(width * 0.032);
  const padRight = lockedMargins
    ? Math.round(lockedMargins.right * pxPerMm)
    : pad;
  const padTop = lockedMargins
    ? Math.round(lockedMargins.top * pxPerMm)
    : pad;
  const contentW = Math.max(280, width - pad - padRight);

  // 3-line Centered Title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = `500 ${Math.round(width * 0.013)}px Inter, system-ui, sans-serif`;
  ctx.fillText(
    (tpl.headerTitle || 'LAPORAN PEMAKAIAN DAN PENDAPATAN LAPANGAN').toUpperCase(),
    width / 2,
    padTop + 16
  );

  ctx.font = `700 ${Math.round(width * 0.022)}px Inter, system-ui, sans-serif`;
  ctx.fillText(venueName.toUpperCase(), width / 2, padTop + 44);

  ctx.font = `500 ${Math.round(width * 0.012)}px Inter, system-ui, sans-serif`;
  ctx.fillText(
    getChampionsPeriodHeading(config.rangeMode, data),
    width / 2,
    padTop + 64
  );
  ctx.textAlign = 'left';

  let cursorY = padTop + 82;

  // Sky-blue table header
  const rowH = Math.round(width * 0.021);
  const fontSize = Math.round(width * 0.0095);
  const cols = [
    { label: 'NO', ratio: 0.035 },
    { label: 'HARI', ratio: 0.055 },
    { label: 'TANGGAL', ratio: 0.075 },
    { label: 'LAPANGAN', ratio: 0.085 },
    { label: 'KLUB', ratio: 0.095 },
    { label: 'NAMA PEMESAN', ratio: 0.14 },
    { label: 'JAM', ratio: 0.09 },
    { label: 'DURASI', ratio: 0.065 },
    { label: 'TOTAL BAYAR', ratio: 0.09 },
    { label: 'TGL. BAYAR', ratio: 0.075 },
    { label: 'METODE BAYAR', ratio: 0.115 },
    { label: 'KET.', ratio: 0.08 },
  ];

  ctx.fillStyle = '#009FE3';
  ctx.fillRect(pad, cursorY, contentW, Math.round(rowH * 1.25));
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.strokeRect(pad, cursorY, contentW, Math.round(rowH * 1.25));

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
  let cx = pad;
  for (const col of cols) {
    const colW = contentW * col.ratio;
    ctx.fillText(
      truncateText(ctx, col.label, colW - 8),
      cx + 5,
      cursorY + Math.round(rowH * 0.8)
    );
    ctx.beginPath();
    ctx.moveTo(cx + colW, cursorY);
    ctx.lineTo(cx + colW, cursorY + Math.round(rowH * 1.25));
    ctx.stroke();
    cx += colW;
  }
  cursorY += Math.round(rowH * 1.25);

  const footerReserve = Math.round(height * 0.16);
  const maxRows = Math.max(
    4,
    Math.floor((height - cursorY - footerReserve - rowH) / rowH)
  );
  const visible = data.schedules.slice(0, maxRows);

  const dateRowCounter = new Map<string, number>();
  visible.forEach((item) => {
    const nextNo = (dateRowCounter.get(item.playDate) ?? 0) + 1;
    dateRowCounter.set(item.playDate, nextNo);

    ctx.fillStyle = item.isFreeBook
      ? tpl.freeBookHighlightColor || '#FEE2E2'
      : item.isMembership
        ? '#ffff00'
        : '#ffffff';
    ctx.fillRect(pad, cursorY, contentW, rowH);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(pad, cursorY, contentW, rowH);

    const vals = [
      `${String(nextNo).padStart(2, '0')}.`,
      nextNo === 1 ? getIndonesianWeekday(item.playDate) : '',
      nextNo === 1 ? formatDateSlash(item.playDate) : '',
      item.courts,
      item.clubName,
      item.bookerName,
      item.timeSlots,
      item.isFreeBook ? '-' : formatDurationLabel(item.durationHours),
      item.isFreeBook ? 'Rp. -' : formatRpDot(item.amount),
      item.paymentDate !== '-' ? formatDateSlash(item.paymentDate) : '-',
      item.paymentMethod,
      item.isMembership
        ? 'Membership'
        : item.isFreeBook
          ? 'Free Book'
          : item.notes,
    ];

    ctx.fillStyle = '#0f172a';
    ctx.font = `500 ${fontSize}px Inter, system-ui, sans-serif`;
    let rx = pad;
    cols.forEach((col, cIdx) => {
      const colW = contentW * col.ratio;
      ctx.fillText(
        truncateText(ctx, vals[cIdx] ?? '', colW - 8),
        rx + 5,
        cursorY + Math.round(rowH * 0.68)
      );
      ctx.beginPath();
      ctx.moveTo(rx + colW, cursorY);
      ctx.lineTo(rx + colW, cursorY + rowH);
      ctx.stroke();
      rx += colW;
    });
    cursorY += rowH;
  });

  // Period Total row
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(pad, cursorY, contentW, rowH);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(pad, cursorY, contentW, rowH);
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.fillText(
    `Total Pemakaian dan Pendapatan Periode ${formatPeriodSpanIndonesian(data.startIso, data.endIso)}`,
    pad + 10,
    cursorY + Math.round(rowH * 0.68)
  );
  ctx.fillText(
    `${formatDurationLabel(data.champions.totalDurationHours)}   ·   ${formatRpDot(data.champions.totalAmount)}`,
    pad + Math.round(contentW * 0.65),
    cursorY + Math.round(rowH * 0.68)
  );
  cursorY += rowH + 22;

  // Bottom summary + signature
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${Math.round(width * 0.0115)}px Inter, system-ui, sans-serif`;
  ctx.fillText('1. Jumlah Reservasi', pad, cursorY);
  ctx.fillText('2. Total Pendapatan', pad + Math.round(contentW * 0.28), cursorY);

  ctx.font = `600 ${Math.round(width * 0.0105)}px Inter, system-ui, sans-serif`;
  ctx.fillText(
    `Via AYO Indonesia : ${data.champions.ayoCount}`,
    pad,
    cursorY + 22
  );
  ctx.fillText(
    formatRpDot(data.champions.ayoAmount),
    pad + Math.round(contentW * 0.28),
    cursorY + 22
  );
  ctx.fillText(
    `Via Manual Book : ${data.champions.manualCount}`,
    pad,
    cursorY + 42
  );
  ctx.fillText(
    formatRpDot(data.champions.manualAmount),
    pad + Math.round(contentW * 0.28),
    cursorY + 42
  );
  ctx.font = `700 ${Math.round(width * 0.011)}px Inter, system-ui, sans-serif`;
  ctx.fillText(`Total : ${data.champions.totalCount}`, pad, cursorY + 64);
  ctx.fillText(
    formatRpDot(data.champions.totalAmount),
    pad + Math.round(contentW * 0.28),
    cursorY + 64
  );

  if (tpl.showSignatures) {
    const cityName = extractCityName(tpl.venueAddress);
    const signerName =
      preparedByName?.trim() || tpl.signatureLeftLabel || 'Admin Operasional';
    ctx.textAlign = 'center';
    const sigX = pad + contentW - Math.round(contentW * 0.14);
    ctx.font = `500 ${Math.round(width * 0.0105)}px Inter, system-ui, sans-serif`;
    ctx.fillText(
      `${cityName}, ${formatLongDateIndonesian(data.endIso)}`,
      sigX,
      cursorY + 20
    );
    ctx.fillText(tpl.signatureRightLabel || 'Dibuat Oleh,', sigX, cursorY + 38);
    ctx.fillText(signerName, sigX, cursorY + 78);
    ctx.textAlign = 'left';
  }

  await new Promise<void>((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        triggerDownload(
          blob,
          `spil-report-${data.fileSlug}-${config.paperSize}.png`
        );
      }
      resolve();
    }, 'image/png');
  });
}

export async function runReportExport(params: {
  entries: SpilEntry[];
  bookings: ScheduleBooking[];
  venueName: string;
  config: ExportReportConfig;
  template?: ReportTemplateSettings;
  preparedByName?: string;
}): Promise<PreparedReportData> {
  const { entries, bookings, venueName, config, template, preparedByName } = params;
  const tpl = template ?? DEFAULT_REPORT_TEMPLATE;
  const prepared = prepareReportData(
    entries,
    bookings,
    config.rangeMode,
    config.periodOffset
  );

  switch (config.format) {
    case 'csv':
      exportReportAsCsv(prepared, venueName, config.rangeMode, tpl);
      break;
    case 'excel':
      exportReportAsExcel(
        prepared,
        venueName,
        config.rangeMode,
        tpl,
        preparedByName
      );
      break;
    case 'pdf':
      exportReportAsPdf(prepared, venueName, config, tpl, preparedByName);
      break;
    case 'png':
      await exportReportAsPng(
        prepared,
        venueName,
        config,
        tpl,
        preparedByName
      );
      break;
  }

  return prepared;
}
