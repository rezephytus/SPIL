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
  category: 'Regular' | 'Membership' | 'Internal';
  bookerName: string;
  clubName: string;
  courts: string;
  timeSlots: string;
  paymentMethod: string;
  paymentDate: string;
  discount: string;
  discountNote: string;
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

function formatBookingSlotsSummary(booking: ScheduleBooking): string {
  if (!booking.courtTimeSlots || booking.courts.length <= 1) {
    return booking.timeSlots.join(', ');
  }
  const firstSlots = (
    booking.courtTimeSlots[booking.courts[0]] ?? booking.timeSlots
  ).join(', ');
  const allSame = booking.courts.every(
    (c) => (booking.courtTimeSlots?.[c] ?? booking.timeSlots).join(', ') === firstSlots
  );
  if (allSame) return firstSlots;
  return booking.courts
    .map(
      (c) =>
        `${c}: ${(booking.courtTimeSlots?.[c] ?? booking.timeSlots).join(', ')}`
    )
    .join(' | ');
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

  const periodDates = enumerateIsoDates(startIso, endIso);
  const schedules: PeriodScheduleOccurrence[] = [];

  for (const booking of bookings) {
    const categoryLabel =
      booking.scheduleType === 'regular'
        ? 'Regular'
        : booking.scheduleType === 'membership'
          ? 'Membership'
          : 'Internal';
    const isInternal = booking.scheduleType === 'internal';
    const discountStr = isInternal
      ? '-'
      : formatBookingDiscount(
          booking.discountType,
          booking.discountValue,
          booking.discountScope
        ) || '-';
    const discountNoteStr =
      isInternal || !booking.discountValue || booking.discountValue <= 0
        ? '-'
        : booking.discountNote?.trim() || '-';

    if (booking.scheduleType === 'membership') {
      for (const iso of periodDates) {
        const weekday = getIndonesianWeekday(iso);
        if (
          booking.membershipMonth === iso.slice(0, 7) &&
          booking.membershipDays?.includes(weekday)
        ) {
          const activeCourts = booking.courts.filter(
            (court) =>
              getBookingActiveSlotsForDateCourt(booking, iso, court).length > 0
          );
          if (activeCourts.length === 0) continue;

          const activeSlotLabel = activeCourts
            .map((court) => {
              const s = getBookingActiveSlotsForDateCourt(booking, iso, court);
              return activeCourts.length > 1
                ? `${court}: ${s.join(', ')}`
                : s.join(', ');
            })
            .join(' | ');

          schedules.push({
            playDate: iso,
            category: categoryLabel,
            bookerName: booking.bookerName,
            clubName: booking.clubName.trim() || '-',
            courts: activeCourts.join(', '),
            timeSlots: activeSlotLabel,
            paymentMethod: booking.paymentMethod,
            paymentDate: booking.paymentDate || '-',
            discount: discountStr,
            discountNote: discountNoteStr,
          });
        }
      }
    } else if (booking.playDate >= startIso && booking.playDate <= endIso) {
      schedules.push({
        playDate: booking.playDate,
        category: categoryLabel,
        bookerName: booking.bookerName,
        clubName: booking.clubName.trim() || '-',
        courts: booking.courts.join(', '),
        timeSlots: formatBookingSlotsSummary(booking),
        paymentMethod: isInternal ? '-' : booking.paymentMethod,
        paymentDate: isInternal ? '-' : booking.paymentDate || '-',
        discount: discountStr,
        discountNote: discountNoteStr,
      });
    }
  }

  schedules.sort(
    (a, b) =>
      a.playDate.localeCompare(b.playDate) ||
      a.timeSlots.localeCompare(b.timeSlots)
  );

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

function exportReportAsCsv(
  data: PreparedReportData,
  venueName: string,
  rangeMode: ExportRangeMode,
  tpl: ReportTemplateSettings
): void {
  const rangeLabel = rangeMode === 'weekly' ? 'Mingguan' : 'Bulanan';
  const rawUploaded = getUploadedTemplateForRange(tpl, rangeMode);
  const uploaded = rawUploaded?.enabled ? rawUploaded : null;
  const txMapping = uploaded?.tableMappings.find(
    (m) => m.section === 'transactions'
  );
  const schMapping = uploaded?.tableMappings.find(
    (m) => m.section === 'schedules'
  );

  const lines: (string | number)[][] = [
    [tpl.headerTitle || 'SPIL — Laporan Keuangan & Jadwal'],
    ['Venue', venueName],
    ...(tpl.venueAddress ? [['Alamat', tpl.venueAddress]] : []),
    ['Periode', `${rangeLabel} (${data.rangeTitle})`],
  ];

  if (tpl.includeSummaryCards) {
    lines.push(
      ['Total Pemasukan', data.totalIncome],
      ['Total Pengeluaran', data.totalExpense],
      ['Saldo Bersih', data.netBalance]
    );
  }

  if (tpl.includeTransactions) {
    const customCols = txMapping && txMapping.columns.length > 0 ? txMapping.columns : null;
    lines.push(
      [],
      ['TRANSAKSI KEUANGAN'],
      customCols
        ? customCols.map((c) => c.headerText)
        : [
            'Tanggal',
            'Tipe',
            'Keterangan',
            'Kategori',
            'Lokasi',
            'Petugas',
            'Metode',
            'Nominal (IDR)',
            'Catatan',
          ]
    );

    if (data.entries.length === 0) {
      lines.push(['Tidak ada transaksi pada periode ini']);
    } else {
      for (const e of data.entries) {
        lines.push(
          customCols
            ? customCols.map((c) =>
                getMappedFieldValue(c.field, e, null, tpl.includeDiscountDetails)
              )
            : [
                e.date,
                e.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
                e.title,
                e.category,
                e.location,
                e.pic,
                e.method,
                e.amount,
                e.notes,
              ]
        );
      }
    }
  }

  if (tpl.includeSchedules) {
    const customCols =
      schMapping && schMapping.columns.length > 0 ? schMapping.columns : null;
    lines.push([]);
    lines.push(['JADWAL & RESERVASI LAPANGAN']);
    lines.push(
      customCols
        ? customCols.map((c) => c.headerText)
        : [
            'Tanggal Main',
            'Kategori',
            'Nama Pemesan',
            'Nama Klub',
            'Lapangan',
            'Jam Main',
            'Metode Bayar',
            'Tanggal Bayar',
            ...(tpl.includeDiscountDetails
              ? ['Diskon', 'Keterangan Diskon']
              : []),
          ]
    );

    if (data.schedules.length === 0) {
      lines.push(['Tidak ada jadwal pada periode ini']);
    } else {
      for (const s of data.schedules) {
        lines.push(
          customCols
            ? customCols.map((c) =>
                getMappedFieldValue(c.field, null, s, tpl.includeDiscountDetails)
              )
            : [
                s.playDate,
                s.category,
                s.bookerName,
                s.clubName,
                s.courts,
                s.timeSlots,
                s.paymentMethod,
                s.paymentDate,
                ...(tpl.includeDiscountDetails
                  ? [s.discount, s.discountNote]
                  : []),
              ]
        );
      }
    }
  }

  if (tpl.footerNote) {
    lines.push([], ['Catatan', tpl.footerNote]);
  }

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
  tpl: ReportTemplateSettings
): void {
  const uploaded = getUploadedTemplateForRange(tpl, rangeMode);
  if (uploaded?.enabled && uploaded.workbookBase64) {
    exportReportUsingUploadedExcelTemplate(data, venueName, rangeMode, tpl);
    return;
  }

  const wb = XLSX.utils.book_new();
  const rangeLabel = rangeMode === 'weekly' ? 'Mingguan' : 'Bulanan';

  const summaryRows: (string | number)[][] = [
    [tpl.headerTitle || 'Laporan Keuangan & Jadwal SPIL', ''],
    ['Subjudul', tpl.subHeaderText || '-'],
    ['Nama Venue', venueName],
    ['Alamat Venue', tpl.venueAddress || '-'],
    ['Tipe Periode', rangeLabel],
    ['Rentang Tanggal', data.rangeTitle],
    [
      'Dicetak Pada',
      new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date()),
    ],
    ['', ''],
    ...(tpl.includeSummaryCards
      ? [
          ['Total Pemasukan', data.totalIncome],
          ['Total Pengeluaran', data.totalExpense],
          ['Saldo Bersih', data.netBalance],
        ]
      : []),
    ['Jumlah Transaksi', data.entries.length],
    ['Jumlah Jadwal Lapangan', data.schedules.length],
    ...(tpl.footerNote ? [['Catatan Laporan', tpl.footerNote]] : []),
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [{ wch: 28 }, { wch: 38 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Ringkasan');

  if (tpl.includeTransactions) {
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
      { wch: 34 },
      { wch: 22 },
      { wch: 20 },
      { wch: 18 },
      { wch: 12 },
      { wch: 16 },
      { wch: 30 },
    ];
    XLSX.utils.book_append_sheet(wb, entrySheet, 'Transaksi');
  }

  if (tpl.includeSchedules) {
    const scheduleHeaders = [
      'Tanggal Main',
      'Kategori',
      'Pemesan',
      'Nama Klub',
      'Lapangan',
      'Jam Main',
      'Metode Bayar',
      'Tanggal Bayar',
      ...(tpl.includeDiscountDetails ? ['Diskon', 'Keterangan Diskon'] : []),
    ];
    const scheduleRows = data.schedules.map((s) => [
      s.playDate,
      s.category,
      s.bookerName,
      s.clubName,
      s.courts,
      s.timeSlots,
      s.paymentMethod,
      s.paymentDate,
      ...(tpl.includeDiscountDetails ? [s.discount, s.discountNote] : []),
    ]);
    const scheduleSheet = XLSX.utils.aoa_to_sheet([
      scheduleHeaders,
      ...scheduleRows,
    ]);
    scheduleSheet['!cols'] = [
      { wch: 13 },
      { wch: 13 },
      { wch: 22 },
      { wch: 18 },
      { wch: 18 },
      { wch: 20 },
      { wch: 18 },
      { wch: 14 },
      ...(tpl.includeDiscountDetails ? [{ wch: 14 }, { wch: 26 }] : []),
    ];
    XLSX.utils.book_append_sheet(wb, scheduleSheet, 'Jadwal');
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
  tpl: ReportTemplateSettings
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
  const fallbackMargin = config.paperSize === 'a5' ? 10 : 14;
  const uploadedForRange = getUploadedTemplateForRange(tpl, config.rangeMode);
  const lockedMargins =
    uploadedForRange?.enabled && uploadedForRange.lockOriginalLayout
      ? getLockedMarginsMm(uploadedForRange.margins)
      : null;
  const marginLeft = lockedMargins ? lockedMargins.left : fallbackMargin;
  const marginRight = lockedMargins ? lockedMargins.right : fallbackMargin;
  const marginTop = lockedMargins ? lockedMargins.top : fallbackMargin;
  const marginBottom = lockedMargins ? lockedMargins.bottom : fallbackMargin;
  const margin = marginLeft;
  const contentWidth = Math.max(60, pageWidth - marginLeft - marginRight);
  const rangeLabel = config.rangeMode === 'weekly' ? 'Mingguan' : 'Bulanan';

  // Header Banner
  const hasAddress = Boolean(tpl.venueAddress.trim());
  const headerHeight = hasAddress ? 26 : 22;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(marginLeft, marginTop, contentWidth, headerHeight, 3, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(config.paperSize === 'a5' ? 11.5 : 13.5);
  doc.text(
    tpl.headerTitle || 'SPIL — Laporan Keuangan & Jadwal',
    marginLeft + 5,
    marginTop + 8.5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(config.paperSize === 'a5' ? 7.8 : 8.8);
  doc.setTextColor(203, 213, 225);
  const subParts = [venueName];
  if (tpl.subHeaderText.trim()) subParts.push(tpl.subHeaderText.trim());
  subParts.push(`Periode ${rangeLabel}: ${data.rangeTitle}`);
  doc.text(subParts.join(' · '), marginLeft + 5, marginTop + 15.5);

  if (hasAddress) {
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(tpl.venueAddress.trim(), marginLeft + 5, marginTop + 21.5);
  }

  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${paper.label} ${isLandscape ? 'Landscape' : 'Portrait'}`,
    pageWidth - marginRight - 5,
    marginTop + 8.5,
    { align: 'right' }
  );

  let nextY = marginTop + headerHeight + 5;

  // 3 Summary Cards
  if (tpl.includeSummaryCards) {
    const cardTop = nextY;
    const cardGap = 3;
    const cardWidth = (contentWidth - cardGap * 2) / 3;
    const cardHeight = 16;

    const kpis: { label: string; value: string; accent: [number, number, number] }[] =
      [
        {
          label: 'Total Pemasukan',
          value: formatRupiah(data.totalIncome),
          accent: [16, 185, 129],
        },
        {
          label: 'Total Pengeluaran',
          value: formatRupiah(data.totalExpense),
          accent: [244, 63, 94],
        },
        {
          label: 'Saldo Bersih',
          value: formatRupiah(data.netBalance),
          accent: [53, 178, 239],
        },
      ];

    kpis.forEach((kpi, idx) => {
      const x = margin + idx * (cardWidth + cardGap);
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(x, cardTop, cardWidth, cardHeight, 2, 2, 'F');
      doc.setFillColor(...kpi.accent);
      doc.rect(x, cardTop, 1.5, cardHeight, 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(kpi.label, x + 4, cardTop + 5.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(config.paperSize === 'a5' ? 8.5 : 10);
      doc.setTextColor(15, 23, 42);
      doc.text(kpi.value, x + 4, cardTop + 12);
    });

    nextY = cardTop + cardHeight + 7;
  }

  const docWithAutoTable = doc as jsPDF & {
    lastAutoTable?: { finalY?: number };
  };

  // Section 1: Transaksi Keuangan
  if (tpl.includeTransactions) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`Transaksi Keuangan (${data.entries.length})`, margin, nextY);

    autoTable(doc, {
      startY: nextY + 2.5,
      margin: {
        left: marginLeft,
        right: marginRight,
        top: marginTop,
        bottom: marginBottom,
      },
      head: [['Tanggal', 'Tipe', 'Keterangan', 'Metode', 'Nominal']],
      body:
        data.entries.length > 0
          ? data.entries.map((e) => [
              formatTanggal(e.date),
              e.type === 'income' ? 'Masuk' : 'Keluar',
              `${e.title}${e.location ? ` (${e.location})` : ''}`,
              e.method,
              formatRupiah(e.amount),
            ])
          : [['-', '-', 'Tidak ada transaksi pada periode ini.', '-', '-']],
      styles: {
        fontSize: config.paperSize === 'a5' ? 7 : 8,
        cellPadding: 2.2,
        textColor: [30, 41, 59],
      },
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: config.paperSize === 'a5' ? 22 : 26 },
        1: { cellWidth: 16 },
        3: { cellWidth: 18 },
        4: { halign: 'right', cellWidth: config.paperSize === 'a5' ? 24 : 28 },
      },
    });

    nextY = (docWithAutoTable.lastAutoTable?.finalY ?? nextY + 20) + 8;
  }

  // Section 2: Jadwal & Reservasi
  if (tpl.includeSchedules) {
    if (nextY > pageHeight - Math.max(28, marginBottom + 18)) {
      doc.addPage();
      nextY = marginTop + 4;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Jadwal & Reservasi Lapangan (${data.schedules.length})`,
      marginLeft,
      nextY
    );

    autoTable(doc, {
      startY: nextY + 2.5,
      margin: {
        left: marginLeft,
        right: marginRight,
        top: marginTop,
        bottom: marginBottom,
      },
      head: [
        [
          'Tanggal',
          'Kategori',
          'Pemesan',
          'Lapangan',
          'Jam Main',
          tpl.includeDiscountDetails ? 'Pembayaran / Diskon' : 'Pembayaran',
        ],
      ],
      body:
        data.schedules.length > 0
          ? data.schedules.map((s) => {
              const discPart =
                tpl.includeDiscountDetails && s.discount !== '-'
                  ? ` · Diskon ${s.discount}${s.discountNote !== '-' ? ` (${s.discountNote})` : ''}`
                  : '';
              return [
                formatTanggal(s.playDate),
                s.category,
                s.clubName !== '-'
                  ? `${s.bookerName} (${s.clubName})`
                  : s.bookerName,
                s.courts,
                s.timeSlots,
                s.category === 'Internal'
                  ? '-'
                  : `${s.paymentMethod}${discPart}`,
              ];
            })
          : [['-', '-', 'Tidak ada jadwal pada periode ini.', '-', '-', '-']],
      styles: {
        fontSize: config.paperSize === 'a5' ? 6.8 : 7.8,
        cellPadding: 2.2,
        textColor: [30, 41, 59],
      },
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    nextY = (docWithAutoTable.lastAutoTable?.finalY ?? nextY + 20) + 10;
  }

  // Optional Signature Block
  if (tpl.showSignatures) {
    if (nextY > pageHeight - Math.max(28, marginBottom + 18)) {
      doc.addPage();
      nextY = marginTop + 8;
    }
    const sigWidth = 52;
    const leftX = marginLeft + 8;
    const rightX = pageWidth - marginRight - sigWidth - 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(tpl.signatureLeftLabel || 'Dibuat Oleh', leftX + sigWidth / 2, nextY, {
      align: 'center',
    });
    doc.text(
      tpl.signatureRightLabel || 'Disetujui Oleh',
      rightX + sigWidth / 2,
      nextY,
      { align: 'center' }
    );

    doc.setDrawColor(148, 163, 184);
    doc.line(leftX, nextY + 18, leftX + sigWidth, nextY + 18);
    doc.line(rightX, nextY + 18, rightX + sigWidth, nextY + 18);
  }

  // Footer page numbers & note
  const totalPages = doc.getNumberOfPages();
  const footerY = pageHeight - Math.max(5, Math.min(14, marginBottom * 0.45));
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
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
  tpl: ReportTemplateSettings
): Promise<void> {
  const paper = PAPER_DIMENSIONS_MM[config.paperSize];
  const isLandscape = config.orientation === 'landscape';
  const widthMm = isLandscape ? paper.height : paper.width;
  const heightMm = isLandscape ? paper.width : paper.height;

  // High-resolution print canvas scaled cleanly to selected paper ratio (~6 px per mm)
  const pxPerMm = config.paperSize === 'a5' ? 7 : 6;
  const width = Math.round(widthMm * pxPerMm);
  const height = Math.round(heightMm * pxPerMm);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  const uploadedForRange = getUploadedTemplateForRange(tpl, config.rangeMode);
  const lockedMargins =
    uploadedForRange?.enabled && uploadedForRange.lockOriginalLayout
      ? getLockedMarginsMm(uploadedForRange.margins)
      : null;
  const pad = lockedMargins
    ? Math.round(lockedMargins.left * pxPerMm)
    : Math.round(width * 0.048);
  const padRight = lockedMargins
    ? Math.round(lockedMargins.right * pxPerMm)
    : pad;
  const padTop = lockedMargins
    ? Math.round(lockedMargins.top * pxPerMm)
    : pad;
  const contentW = Math.max(240, width - pad - padRight);
  const rangeLabel = config.rangeMode === 'weekly' ? 'Mingguan' : 'Bulanan';

  // Header Banner
  const headerH = Math.round(height * 0.095);
  ctx.fillStyle = '#0f172a';
  drawRoundedRect(ctx, pad, padTop, contentW, headerH, 18);
  ctx.fill();

  ctx.fillStyle = '#35b2ef';
  drawRoundedRect(ctx, pad, padTop, 10, headerH, 5);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(width * 0.024)}px Inter, system-ui, sans-serif`;
  ctx.fillText(
    truncateText(
      ctx,
      tpl.headerTitle || 'SPIL — Laporan Keuangan & Jadwal',
      contentW * 0.72
    ),
    pad + 28,
    padTop + Math.round(headerH * 0.4)
  );

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 ${Math.round(width * 0.014)}px Inter, system-ui, sans-serif`;
  const subParts = [venueName];
  if (tpl.subHeaderText.trim()) subParts.push(tpl.subHeaderText.trim());
  subParts.push(`Periode ${rangeLabel}: ${data.rangeTitle}`);
  ctx.fillText(
    truncateText(ctx, subParts.join(' · '), contentW - 48),
    pad + 28,
    padTop + Math.round(headerH * 0.72)
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 ${Math.round(width * 0.013)}px Inter, system-ui, sans-serif`;
  ctx.fillText(
    `${paper.label} · ${isLandscape ? 'Landscape' : 'Portrait'}`,
    pad + contentW - 24,
    padTop + Math.round(headerH * 0.4)
  );
  ctx.textAlign = 'left';

  let cursorY = padTop + headerH + 22;

  // 3 Summary Cards
  if (tpl.includeSummaryCards) {
    const kpiTop = cursorY;
    const kpiGap = 16;
    const kpiW = (contentW - kpiGap * 2) / 3;
    const kpiH = Math.round(height * 0.072);

    const kpis = [
      {
        label: 'Total Pemasukan',
        value: formatRupiah(data.totalIncome),
        bar: '#10b981',
      },
      {
        label: 'Total Pengeluaran',
        value: formatRupiah(data.totalExpense),
        bar: '#f43f5e',
      },
      {
        label: 'Saldo Bersih',
        value: formatRupiah(data.netBalance),
        bar: '#35b2ef',
      },
    ];

    kpis.forEach((kpi, idx) => {
      const x = pad + idx * (kpiW + kpiGap);
      ctx.fillStyle = '#ffffff';
      drawRoundedRect(ctx, x, kpiTop, kpiW, kpiH, 14);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = kpi.bar;
      drawRoundedRect(ctx, x, kpiTop, 7, kpiH, 4);
      ctx.fill();

      ctx.fillStyle = '#64748b';
      ctx.font = `600 ${Math.round(width * 0.013)}px Inter, system-ui, sans-serif`;
      ctx.fillText(kpi.label, x + 20, kpiTop + Math.round(kpiH * 0.36));

      ctx.fillStyle = '#0f172a';
      ctx.font = `700 ${Math.round(width * 0.02)}px Inter, system-ui, sans-serif`;
      ctx.fillText(
        truncateText(ctx, kpi.value, kpiW - 30),
        x + 20,
        kpiTop + Math.round(kpiH * 0.76)
      );
    });

    cursorY = kpiTop + kpiH + 28;
  }

  // Table drawing helper
  const sigReserve = tpl.showSignatures ? Math.round(height * 0.09) : 0;
  const footerReserve = Math.round(height * 0.05) + sigReserve;
  const rowH = Math.round(width * 0.027);
  const tableFontSize = Math.round(width * 0.013);
  const sectionTitleSize = Math.round(width * 0.017);

  const drawSectionTable = (
    title: string,
    headers: string[],
    colRatios: number[],
    rows: string[][],
    maxRows: number
  ) => {
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 ${sectionTitleSize}px Inter, system-ui, sans-serif`;
    ctx.fillText(title, pad, cursorY);
    cursorY += 12;

    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, pad, cursorY, contentW, rowH, 8);
    ctx.fill();

    let colX = pad + 14;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${tableFontSize}px Inter, system-ui, sans-serif`;
    headers.forEach((h, i) => {
      const w = contentW * colRatios[i] - 12;
      ctx.fillText(
        truncateText(ctx, h, w),
        colX,
        cursorY + Math.round(rowH * 0.65)
      );
      colX += contentW * colRatios[i];
    });
    cursorY += rowH;

    const visibleRows = rows.slice(0, maxRows);
    if (visibleRows.length === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pad, cursorY, contentW, rowH);
      ctx.fillStyle = '#64748b';
      ctx.font = `400 ${tableFontSize}px Inter, system-ui, sans-serif`;
      ctx.fillText(
        'Tidak ada data pada periode ini.',
        pad + 14,
        cursorY + Math.round(rowH * 0.65)
      );
      cursorY += rowH;
    } else {
      visibleRows.forEach((row, rIdx) => {
        ctx.fillStyle = rIdx % 2 === 0 ? '#ffffff' : '#f1f5f9';
        ctx.fillRect(pad, cursorY, contentW, rowH);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad, cursorY + rowH);
        ctx.lineTo(pad + contentW, cursorY + rowH);
        ctx.stroke();

        let cx = pad + 14;
        ctx.fillStyle = '#1e293b';
        ctx.font = `500 ${tableFontSize}px Inter, system-ui, sans-serif`;
        row.forEach((cell, i) => {
          const w = contentW * colRatios[i] - 16;
          ctx.fillText(
            truncateText(ctx, cell, w),
            cx,
            cursorY + Math.round(rowH * 0.65)
          );
          cx += contentW * colRatios[i];
        });
        cursorY += rowH;
      });
    }

    if (rows.length > maxRows) {
      ctx.fillStyle = '#64748b';
      ctx.font = `600 ${Math.round(tableFontSize * 0.92)}px Inter, system-ui, sans-serif`;
      ctx.fillText(
        `+ ${rows.length - maxRows} baris lainnya (gunakan PDF / Excel untuk seluruh data)`,
        pad + 10,
        cursorY + Math.round(rowH * 0.65)
      );
      cursorY += rowH;
    }
  };

  const remainingHeight = height - cursorY - footerReserve;
  const maxRowsTotal = Math.max(4, Math.floor((remainingHeight - 90) / rowH));
  const bothSections = tpl.includeTransactions && tpl.includeSchedules;
  const maxEntryRows = bothSections
    ? Math.max(3, Math.floor(maxRowsTotal * 0.45))
    : maxRowsTotal;
  const maxScheduleRows = bothSections
    ? Math.max(3, maxRowsTotal - maxEntryRows)
    : maxRowsTotal;

  if (tpl.includeTransactions) {
    drawSectionTable(
      `Transaksi Keuangan (${data.entries.length})`,
      ['Tanggal', 'Tipe', 'Keterangan', 'Metode', 'Nominal'],
      [0.16, 0.12, 0.42, 0.13, 0.17],
      data.entries.map((e) => [
        formatTanggal(e.date),
        e.type === 'income' ? 'Masuk' : 'Keluar',
        e.title,
        e.method,
        formatRupiah(e.amount),
      ]),
      maxEntryRows
    );
    cursorY += 24;
  }

  if (tpl.includeSchedules) {
    drawSectionTable(
      `Jadwal & Reservasi (${data.schedules.length})`,
      ['Tanggal', 'Kategori', 'Pemesan', 'Lapangan', 'Jam Main'],
      [0.18, 0.14, 0.3, 0.18, 0.2],
      data.schedules.map((s) => [
        formatTanggal(s.playDate),
        s.category,
        s.bookerName,
        s.courts,
        s.timeSlots,
      ]),
      maxScheduleRows
    );
  }

  if (tpl.showSignatures) {
    const sigTop = height - footerReserve + 12;
    const sigW = Math.round(contentW * 0.26);
    const leftCenter = pad + sigW / 2 + 20;
    const rightCenter = pad + contentW - sigW / 2 - 20;

    ctx.fillStyle = '#475569';
    ctx.font = `600 ${Math.round(width * 0.013)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(tpl.signatureLeftLabel || 'Dibuat Oleh', leftCenter, sigTop);
    ctx.fillText(
      tpl.signatureRightLabel || 'Disetujui Oleh',
      rightCenter,
      sigTop
    );

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(leftCenter - sigW / 2, sigTop + Math.round(height * 0.048));
    ctx.lineTo(leftCenter + sigW / 2, sigTop + Math.round(height * 0.048));
    ctx.moveTo(rightCenter - sigW / 2, sigTop + Math.round(height * 0.048));
    ctx.lineTo(rightCenter + sigW / 2, sigTop + Math.round(height * 0.048));
    ctx.stroke();
    ctx.textAlign = 'left';
  }

  // Footer
  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 ${Math.round(width * 0.012)}px Inter, system-ui, sans-serif`;
  const footerText = tpl.footerNote.trim()
    ? `${tpl.footerNote.trim()} · ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date())}`
    : `Dicetak via SPIL · ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}`;
  ctx.fillText(
    truncateText(ctx, footerText, contentW),
    pad,
    height - Math.round(pad * 0.5)
  );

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
}): Promise<PreparedReportData> {
  const { entries, bookings, venueName, config, template } = params;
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
      exportReportAsExcel(prepared, venueName, config.rangeMode, tpl);
      break;
    case 'pdf':
      exportReportAsPdf(prepared, venueName, config, tpl);
      break;
    case 'png':
      await exportReportAsPng(prepared, venueName, config, tpl);
      break;
  }

  return prepared;
}
