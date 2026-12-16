import * as XLSX from 'xlsx';
import {
  ScheduleBooking,
  ScheduleType,
  SpilEntry,
  UploadedReportTemplate,
} from '../types/spil';
import { formatTanggalPendek, getIndonesianWeekday } from './format';
import { extractPdfStructure } from './pdfParser';
import { analyzeUploadedReportTemplate } from './templateAnalyzer';

export interface ParsedBookingUploadResult {
  bookings: ScheduleBooking[];
  entries: SpilEntry[];
  scannedTemplate: UploadedReportTemplate;
  detectedPeriodMode: 'weekly' | 'monthly';
  venueNameHint?: string;
  summary: {
    rawRowCount: number;
    bookingCount: number;
    membershipCount: number;
    regularCount: number;
    freeCount: number;
    internalCount: number;
    totalAmount: number;
    minDate: string;
    maxDate: string;
    dateRangeLabel: string;
  };
}

function normalizeCourtLabel(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  const match = cleaned.match(/(?:lapangan|lap\.?|court)\s*0*(\d+)/i);
  if (match) {
    const num = Number(match[1]);
    if (Number.isFinite(num) && num > 0) {
      return `Lapangan ${String(num).padStart(2, '0')}`;
    }
  }
  return cleaned;
}

function parseIndonesianOrIsoDate(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';

  // YYYY-MM-DD
  const isoMatch = cleaned.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = cleaned.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    const day = Number(d);
    const mon = Number(m);
    if (day >= 1 && day <= 31 && mon >= 1 && mon <= 12) {
      return `${y}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  return '';
}

function expandTimeRangeToSlots(raw: string): string[] {
  const cleaned = raw.trim();
  if (!cleaned) return [];

  // Handle comma/pipe separated explicit slots first if multiple ranges exist
  const parts = cleaned
    .split(/[,|]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const slots: string[] = [];
  for (const part of parts) {
    const match = part.match(
      /(\d{1,2})[.:](\d{2})\s*[-–—]\s*(\d{1,2})[.:](\d{2})/
    );
    if (!match) continue;
    const sh = Number(match[1]);
    const sm = Number(match[2]);
    const eh = Number(match[3]);
    const em = Number(match[4]);
    const startMins = sh * 60 + sm;
    const endMins = eh * 60 + em;
    if (
      !Number.isFinite(startMins) ||
      !Number.isFinite(endMins) ||
      endMins <= startMins
    ) {
      continue;
    }

    // If aligned to 60-minute increments, expand into 1-hour operational blocks
    if (sm === 0 && em === 0 && endMins - startMins >= 60) {
      for (let m = startMins; m + 60 <= endMins; m += 60) {
        const h1 = String(Math.floor(m / 60)).padStart(2, '0');
        const h2 = String(Math.floor((m + 60) / 60)).padStart(2, '0');
        slots.push(`${h1}:00 - ${h2}:00`);
      }
    } else {
      const h1 = String(sh).padStart(2, '0');
      const m1 = String(sm).padStart(2, '0');
      const h2 = String(eh).padStart(2, '0');
      const m2 = String(em).padStart(2, '0');
      slots.push(`${h1}:${m1} - ${h2}:${m2}`);
    }
  }

  return Array.from(new Set(slots));
}

function parseRupiahAmount(raw: string): number | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  if (/^rp\.?\s*-$/i.test(cleaned) || cleaned === '-') return 0;

  // Reject pure date/time/duration strings
  if (
    /^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(cleaned) ||
    /^\d{1,2}[.:]\d{2}\s*[-–]/.test(cleaned)
  ) {
    return null;
  }

  const hasCurrencyOrDigits =
    /rp/i.test(cleaned) || /^\d[\d.,]*$/.test(cleaned);
  if (!hasCurrencyOrDigits) return null;

  const digits = cleaned.replace(/[^\d]/g, '');
  if (!digits) return null;
  const value = Number(digits);
  if (!Number.isFinite(value)) return null;
  // Filter out tiny index numbers like "01" unless explicitly prefixed with Rp
  if (!/rp/i.test(cleaned) && value > 0 && value < 500) return null;
  return value;
}

function normalizePaymentMethod(raw: string): string {
  const clean = raw.trim();
  if (!clean) return 'QRIS';
  const low = clean.toLowerCase();
  if (low === 'qris') return 'QRIS';
  if (low.includes('ayo')) return 'Via AYO Indonesia';
  if (low.includes('transfer') || low.includes('bca') || low.includes('mandiri'))
    return 'Transfer';
  if (low.includes('tunai') || low.includes('cash')) return 'Tunai';
  return clean;
}

function isSummaryOrFooterRow(rowText: string): boolean {
  const low = rowText.toLowerCase();
  return (
    low.includes('total pemakaian dan pendapatan') ||
    low.includes('jumlah reservasi') ||
    low.includes('total pendapatan') ||
    low.includes('dibuat oleh') ||
    low.includes('dari minggu lalu') ||
    low.includes('dari bulan lalu') ||
    low.startsWith('laporan pemakaian') ||
    low.startsWith('periode ')
  );
}

interface ParsedRowCandidate {
  playDate: string;
  courts: string[];
  clubName: string;
  bookerName: string;
  timeSlots: string[];
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  scheduleType: ScheduleType;
  notes: string;
}

function findColumnIndexes(rows: string[][]): {
  headerEndIdx: number;
  colMap: Partial<Record<string, number>>;
} {
  const colMap: Partial<Record<string, number>> = {};
  let headerEndIdx = -1;

  const maxScan = Math.min(rows.length, 15);
  for (let r = 0; r < maxScan; r++) {
    const row = rows[r];
    const rowMatched: Partial<Record<string, number>> = {};
    let hits = 0;

    row.forEach((cell, cIdx) => {
      const h = cell
        .toLowerCase()
        .replace(/[_*#()[\]{}.]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!h) return;

      if (h === 'no' || h === 'nomor') {
        rowMatched.no = cIdx;
        hits++;
      } else if (h === 'hari') {
        rowMatched.hari = cIdx;
        hits++;
      } else if (
        h === 'tanggal' ||
        h === 'tanggal main' ||
        h === 'tgl main' ||
        h === 'play date'
      ) {
        rowMatched.playDate = cIdx;
        hits++;
      } else if (h === 'lapangan' || h === 'court') {
        rowMatched.courts = cIdx;
        hits++;
      } else if (h === 'nama klub' || h === 'klub' || h === 'club') {
        rowMatched.clubName = cIdx;
        hits++;
      } else if (
        h === 'nama pemesan' ||
        h === 'pemesan' ||
        h === 'booker' ||
        h === 'penyewa'
      ) {
        rowMatched.bookerName = cIdx;
        hits++;
      } else if (
        h === 'jam pemakaian' ||
        h === 'jam main' ||
        h === 'waktu main' ||
        h === 'jam'
      ) {
        rowMatched.timeSlots = cIdx;
        hits++;
      } else if (
        h === 'total bayar' ||
        h === 'nominal' ||
        h === 'nominal idr' ||
        h === 'amount' ||
        h === 'harga'
      ) {
        rowMatched.amount = cIdx;
        hits++;
      } else if (
        h === 'tgl bayar' ||
        h === 'tanggal bayar' ||
        h === 'payment date'
      ) {
        rowMatched.paymentDate = cIdx;
        hits++;
      } else if (
        h === 'metode pembayaran' ||
        h === 'metode bayar' ||
        h === 'metode'
      ) {
        rowMatched.paymentMethod = cIdx;
        hits++;
      } else if (h === 'kategori' || h === 'category') {
        rowMatched.category = cIdx;
        hits++;
      } else if (h === 'keterangan' || h === 'catatan' || h === 'notes') {
        if (rowMatched.category === undefined) {
          rowMatched.category = cIdx;
        } else {
          rowMatched.notes = cIdx;
        }
        hits++;
      }
    });

    if (hits >= 3) {
      Object.assign(colMap, rowMatched);
      headerEndIdx = r;
    }
  }

  return { headerEndIdx, colMap };
}

function parseRowViaHeaders(
  row: string[],
  colMap: Partial<Record<string, number>>,
  lastPlayDate: string
): ParsedRowCandidate | null {
  const get = (key: string): string => {
    const idx = colMap[key];
    return idx !== undefined ? (row[idx] ?? '').trim() : '';
  };

  const courtStr = get('courts');
  const courts = courtStr
    .split(/[,|]+/)
    .map(normalizeCourtLabel)
    .filter(Boolean);
  const timeSlots = expandTimeRangeToSlots(get('timeSlots'));
  const bookerName = get('bookerName');

  if (courts.length === 0 || timeSlots.length === 0 || !bookerName) {
    return null;
  }

  const parsedDate = parseIndonesianOrIsoDate(get('playDate')) || lastPlayDate;
  if (!parsedDate) return null;

  const rawClub = get('clubName');
  const clubName = rawClub === '-' ? '' : rawClub;
  const amount = parseRupiahAmount(get('amount')) ?? 0;
  const paymentDate = parseIndonesianOrIsoDate(get('paymentDate')) || parsedDate;
  const paymentMethod = normalizePaymentMethod(get('paymentMethod'));

  const categoryText = `${get('category')} ${get('notes')}`.toLowerCase();
  const isFreeKeyword =
    categoryText.includes('free book') ||
    categoryText.includes('free bonus') ||
    categoryText.includes('kompensasi') ||
    categoryText.includes('extra 1 jam') ||
    (amount === 0 &&
      (categoryText.includes('bocor') || categoryText.includes('free')));

  const scheduleType: ScheduleType = categoryText.includes('membership')
    ? 'membership'
    : isFreeKeyword
      ? 'free'
      : categoryText.includes('internal')
        ? 'internal'
        : 'regular';

  const isNoCharge = scheduleType === 'internal' || scheduleType === 'free';

  return {
    playDate: parsedDate,
    courts,
    clubName,
    bookerName,
    timeSlots,
    amount: isNoCharge ? 0 : amount,
    paymentDate: isNoCharge ? '' : paymentDate,
    paymentMethod:
      scheduleType === 'internal'
        ? '-'
        : scheduleType === 'free'
          ? 'Free Book'
          : paymentMethod,
    scheduleType,
    notes: get('notes'),
  };
}

function parseRowViaPatternFallback(
  row: string[],
  lastPlayDate: string
): ParsedRowCandidate | null {
  const cells = row.map((c) => c.trim()).filter((c) => c !== '');
  if (cells.length < 4) return null;

  // Locate court & timeSlot positions across the row
  let courtIdx = -1;
  let timeIdx = -1;
  let courts: string[] = [];
  let timeSlots: string[] = [];

  for (let i = 0; i < cells.length; i++) {
    if (courtIdx === -1 && /(?:lapangan|court)\s*\d+/i.test(cells[i])) {
      courtIdx = i;
      courts = cells[i]
        .split(/[,|]+/)
        .map(normalizeCourtLabel)
        .filter(Boolean);
    }
    const expanded = expandTimeRangeToSlots(cells[i]);
    if (timeIdx === -1 && expanded.length > 0) {
      timeIdx = i;
      timeSlots = expanded;
    }
  }

  if (courtIdx === -1 || timeIdx === -1 || courts.length === 0 || timeSlots.length === 0) {
    return null;
  }

  // Date before courtIdx is playDate; date after timeIdx is paymentDate
  let playDate = '';
  for (let i = 0; i < courtIdx; i++) {
    const d = parseIndonesianOrIsoDate(cells[i]);
    if (d) {
      playDate = d;
      break;
    }
  }
  playDate = playDate || lastPlayDate;
  if (!playDate) return null;

  // Between courtIdx and timeIdx: clubName (optional or '-') + bookerName
  const middle = cells.slice(courtIdx + 1, timeIdx);
  let clubName = '';
  let bookerName = '';
  if (middle.length === 1) {
    bookerName = middle[0] === '-' ? '' : middle[0];
  } else if (middle.length >= 2) {
    clubName = middle[0] === '-' ? '' : middle[0];
    bookerName = middle.slice(1).join(' ').replace(/^-\s*/, '').trim();
  }
  if (!bookerName) return null;

  // After timeIdx: duration, total bayar, optional daily income, paymentDate, method, category/notes
  const tail = cells.slice(timeIdx + 1);
  let amount = 0;
  let foundFirstAmount = false;
  let paymentDate = '';
  let paymentMethod = 'QRIS';
  let scheduleType: ScheduleType = 'regular';
  const extraNotes: string[] = [];

  for (const token of tail) {
    const low = token.toLowerCase();
    if (/^\d+\s*jam$/i.test(low)) continue;

    if (!foundFirstAmount) {
      const amt = parseRupiahAmount(token);
      if (amt !== null) {
        amount = amt;
        foundFirstAmount = true;
        continue;
      }
    } else if (/^rp\.?\s*[\d.,]+$/i.test(token)) {
      // Skip daily INCOME subtotal column
      continue;
    }

    const d = parseIndonesianOrIsoDate(token);
    if (d && !paymentDate) {
      paymentDate = d;
      continue;
    }

    if (
      low === 'qris' ||
      low.includes('ayo') ||
      low.includes('transfer') ||
      low.includes('tunai')
    ) {
      paymentMethod = normalizePaymentMethod(token);
      continue;
    }

    if (low.includes('membership')) {
      scheduleType = 'membership';
      continue;
    }
    if (
      low.includes('free book') ||
      low.includes('free bonus') ||
      low.includes('kompensasi') ||
      low.includes('extra 1 jam')
    ) {
      scheduleType = 'free';
      continue;
    }
    if (low.includes('internal')) {
      scheduleType = 'internal';
      continue;
    }

    if (token !== '-' && !/^\d+\.$/.test(token)) {
      extraNotes.push(token);
    }
  }

  const joinedNotes = extraNotes.join(' · ');
  if (
    scheduleType === 'regular' &&
    amount === 0 &&
    /free|bocor|kompensasi|extra\s+\d+\s*jam/i.test(joinedNotes)
  ) {
    scheduleType = 'free';
  }
  const isNoCharge = scheduleType === 'internal' || scheduleType === 'free';

  return {
    playDate,
    courts,
    clubName,
    bookerName,
    timeSlots,
    amount: isNoCharge ? 0 : amount,
    paymentDate: isNoCharge ? '' : paymentDate || playDate,
    paymentMethod:
      scheduleType === 'internal'
        ? '-'
        : scheduleType === 'free'
          ? 'Free Book'
          : paymentMethod,
    scheduleType,
    notes: joinedNotes,
  };
}

export async function parseBookingUploadFile(
  file: File
): Promise<ParsedBookingUploadResult> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!['csv', 'xlsx', 'xls', 'xlsm', 'ods', 'pdf'].includes(ext)) {
    throw new Error(
      'Format file tidak didukung. Unggah file .csv, .xlsx, .xls, atau .pdf.'
    );
  }

  const buffer = await file.arrayBuffer();
  let rows: string[][] = [];
  let venueNameHint: string | undefined;

  if (ext === 'pdf') {
    const pdfStruct = await extractPdfStructure(buffer);
    rows = pdfStruct.rows;
  } else {
    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('File tidak memiliki sheet yang dapat dibaca.');
    }
    const sheet = wb.Sheets[firstSheetName];
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      defval: '',
    });
    rows = aoa.map((row) =>
      Array.isArray(row) ? row.map((c) => String(c ?? '').trim()) : []
    );
  }

  if (rows.length === 0) {
    throw new Error('Tidak ditemukan data baris di dalam file yang diunggah.');
  }

  // Try extracting venue hint from top rows
  for (let r = 0; r < Math.min(rows.length, 4); r++) {
    const line = rows[r].filter(Boolean).join(' ').trim();
    if (
      line &&
      !line.toLowerCase().includes('laporan pemakaian') &&
      !line.toLowerCase().startsWith('periode ') &&
      !line.toLowerCase().includes('tanggal') &&
      line.length >= 4 &&
      line.length <= 60
    ) {
      venueNameHint = line;
      break;
    }
  }

  const { headerEndIdx, colMap } = findColumnIndexes(rows);
  const startRow = headerEndIdx >= 0 ? headerEndIdx + 1 : 0;

  let lastPlayDate = '';
  const candidates: ParsedRowCandidate[] = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    const joined = row.filter(Boolean).join(' ').trim();
    if (!joined || isSummaryOrFooterRow(joined)) continue;

    // Look for a date anywhere at the left side to maintain merged-cell context
    for (let c = 0; c < Math.min(4, row.length); c++) {
      const d = parseIndonesianOrIsoDate(row[c]);
      if (d) {
        lastPlayDate = d;
        break;
      }
    }

    const viaHeader =
      Object.keys(colMap).length >= 3
        ? parseRowViaHeaders(row, colMap, lastPlayDate)
        : null;
    const candidate =
      viaHeader ?? parseRowViaPatternFallback(row, lastPlayDate);

    if (candidate) {
      lastPlayDate = candidate.playDate;
      candidates.push(candidate);
    }
  }

  if (candidates.length === 0) {
    throw new Error(
      'Tidak ditemukan data pemesanan lapangan yang valid di file tersebut. Pastikan terdapat kolom Tanggal, Lapangan, Pemesan, dan Jam Main.'
    );
  }

  const baseNow = Date.now();
  const bookings: ScheduleBooking[] = [];
  const membershipGroups = new Map<
    string,
    {
      first: ParsedRowCandidate;
      totalAmount: number;
      dates: string[];
    }
  >();

  let regularCount = 0;
  let freeCount = 0;
  let internalCount = 0;

  candidates.forEach((item, idx) => {
    if (item.scheduleType === 'membership') {
      const month = item.playDate.slice(0, 7);
      const weekday = getIndonesianWeekday(item.playDate);
      const key = [
        month,
        weekday,
        item.bookerName.trim().toLowerCase(),
        item.clubName.trim().toLowerCase(),
        item.courts.join('|'),
        item.timeSlots.join('|'),
      ].join('::');

      const existing = membershipGroups.get(key);
      if (existing) {
        existing.totalAmount += item.amount;
        existing.dates.push(item.playDate);
      } else {
        membershipGroups.set(key, {
          first: item,
          totalAmount: item.amount,
          dates: [item.playDate],
        });
      }
    } else {
      if (item.scheduleType === 'internal') internalCount += 1;
      else if (item.scheduleType === 'free') freeCount += 1;
      else regularCount += 1;

      const courtTimeSlots: Record<string, string[]> = {};
      for (const c of item.courts) {
        courtTimeSlots[c] = item.timeSlots;
      }

      bookings.push({
        id: `spil-imp-${baseNow}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        scheduleType: item.scheduleType,
        playDate: item.playDate,
        bookerName: item.bookerName,
        clubName: item.clubName,
        courts: item.courts,
        timeSlots: item.timeSlots,
        courtTimeSlots,
        paymentMethod: item.paymentMethod,
        paymentDate: item.paymentDate,
        amount: item.amount,
        notes: item.notes,
        createdAt: baseNow - idx,
      });
    }
  });

  let mIdx = 0;
  for (const group of membershipGroups.values()) {
    const first = group.first;
    const month = first.playDate.slice(0, 7);
    const weekday = getIndonesianWeekday(first.playDate);
    const courtTimeSlots: Record<string, string[]> = {};
    for (const c of first.courts) {
      courtTimeSlots[c] = first.timeSlots;
    }

    bookings.push({
      id: `spil-imp-mem-${baseNow}-${mIdx}-${Math.random().toString(36).slice(2, 6)}`,
      scheduleType: 'membership',
      playDate: `${month}-01`,
      membershipMonth: month,
      membershipDays: weekday ? [weekday] : ['Senin'],
      bookerName: first.bookerName,
      clubName: first.clubName,
      courts: first.courts,
      timeSlots: first.timeSlots,
      courtTimeSlots,
      paymentMethod: first.paymentMethod,
      paymentDate: first.paymentDate,
      amount: group.totalAmount,
      notes: first.notes || 'Import Data Pemesanan (Membership)',
      createdAt: baseNow - candidates.length - mIdx,
    });
    mIdx += 1;
  }

  // Create corresponding income entries for paid rows only
  const entries: SpilEntry[] = candidates
    .filter(
      (c) =>
        c.scheduleType !== 'internal' &&
        c.scheduleType !== 'free' &&
        c.amount > 0
    )
    .map((c, idx) => {
      const catLabel =
        c.scheduleType === 'membership' ? 'Membership' : 'Regular';
      const entryMethod: 'Tunai' | 'QRIS' | 'Transfer' =
        c.paymentMethod === 'QRIS'
          ? 'QRIS'
          : c.paymentMethod === 'Tunai'
            ? 'Tunai'
            : 'Transfer';

      return {
        id: `spil-imp-inc-${baseNow}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'income',
        date: c.playDate,
        title: `Jadwal ${catLabel} · ${c.bookerName}`,
        category:
          c.scheduleType === 'membership' ? 'Membership' : 'Setoran Lapangan',
        location: c.courts.join(', '),
        amount: c.amount,
        method: entryMethod,
        pic: c.bookerName,
        notes: `${c.timeSlots.join(', ')}${c.clubName ? ` · Klub: ${c.clubName}` : ''}`,
        createdAt: baseNow - idx,
      };
    });

  const sortedDates = Array.from(
    new Set(candidates.map((c) => c.playDate))
  ).sort((a, b) => a.localeCompare(b));
  const minDate = sortedDates[0] ?? '';
  const maxDate = sortedDates[sortedDates.length - 1] ?? minDate;

  let daySpan = 1;
  if (minDate && maxDate) {
    const [sy, sm, sd] = minDate.split('-').map(Number);
    const [ey, em, ed] = maxDate.split('-').map(Number);
    const diff =
      (new Date(ey, em - 1, ed).getTime() -
        new Date(sy, sm - 1, sd).getTime()) /
      86_400_000;
    daySpan = Math.max(1, Math.round(diff) + 1);
  }

  const detectedPeriodMode: 'weekly' | 'monthly' =
    daySpan <= 8 ? 'weekly' : 'monthly';

  const scannedTemplate = await analyzeUploadedReportTemplate(file, {
    source: 'booking_upload',
    importedRecordCount: candidates.length,
  });

  const totalAmount = candidates.reduce((sum, c) => sum + c.amount, 0);
  const dateRangeLabel =
    minDate && maxDate
      ? minDate === maxDate
        ? formatTanggalPendek(minDate)
        : `${formatTanggalPendek(minDate)} – ${formatTanggalPendek(maxDate)}`
      : '-';

  return {
    bookings,
    entries,
    scannedTemplate,
    detectedPeriodMode,
    venueNameHint,
    summary: {
      rawRowCount: candidates.length,
      bookingCount: bookings.length,
      membershipCount: membershipGroups.size,
      regularCount,
      freeCount,
      internalCount,
      totalAmount,
      minDate,
      maxDate,
      dateRangeLabel,
    },
  };
}
