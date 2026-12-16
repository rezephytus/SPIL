import { jsPDF } from 'jspdf';
import {
  DiscountScope,
  InvoiceExtraItem,
  ReportTemplateSettings,
  ScheduleBooking,
  UserProfile,
  VenueSettings,
} from '../types/spil';
import {
  calculateCourtDatePrice,
  computeNetHourlyRate,
  countMembershipSessionDays,
  formatBookingDiscount,
  formatBulanTahun,
  formatRupiah,
  formatTanggal,
  getBookingActiveSlotsForDateCourt,
  getIndonesianWeekday,
  getLocalIsoDate,
} from './format';

export interface InvoiceLineItem {
  court: string;
  courtDisplay: string;
  slots: string[];
  timeRangeDot: string;
  hoursPerSession: number;
  sessionDays: number;
  totalHours: number;
  unitRate: number;
  lineGross: number;
}

export interface InvoiceExtraCategoryGroup {
  category: string;
  items: InvoiceExtraItem[];
  subtotal: number;
}

export interface ComputedInvoice {
  invoiceNumber: string;
  booking: ScheduleBooking;
  category: 'membership' | 'regular';
  issueDate: string;
  periodLabel: string;
  playDateLongLabel: string;
  orderDateLongLabel: string;
  paymentStatusDetailLabel: string;
  sessionDays: number;
  totalHours: number;
  hourlyRate: number;
  subtotal: number;
  discountAmount: number;
  discountLabel: string;
  discountNote: string;
  courtTotal: number;
  extraItems: InvoiceExtraItem[];
  extraGroups: InvoiceExtraCategoryGroup[];
  extraTotal: number;
  totalAmount: number;
  isPaid: boolean;
  isRescheduleTransfer: boolean;
  paymentStatusLabel: 'Lunas' | 'Belum Lunas';
  lines: InvoiceLineItem[];
}

export function buildCustomerKey(
  bookerName: string,
  clubName?: string
): string {
  const normName = bookerName.trim().toLowerCase().replace(/\s+/g, ' ');
  const normClub = (clubName ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return `${normName}::${normClub}`;
}

export function formatRpDotInvoice(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return amount < 0 ? `-Rp. ${formatted}` : `Rp. ${formatted}`;
}

export function formatLongDateWithWeekday(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  const weekday = getIndonesianWeekday(isoDate);
  const datePart = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
  return weekday ? `${weekday}, ${datePart}` : datePart;
}

function formatShortPaidDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatCourtNameClean(court: string): string {
  const m = court.trim().match(/^(lapangan|court)\s*0*(\d+)$/i);
  if (m) return `Lapangan ${Number(m[2])}`;
  return court.trim();
}

function formatSlotsRangeDot(slots: string[]): string {
  if (slots.length === 0) return '-';
  const parsed: [number, number][] = [];
  for (const s of slots) {
    const m = s.match(/(\d{1,2})[.:](\d{2})\s*[-–—]\s*(\d{1,2})[.:](\d{2})/);
    if (m) {
      parsed.push([
        Number(m[1]) * 60 + Number(m[2]),
        Number(m[3]) * 60 + Number(m[4]),
      ]);
    }
  }
  if (parsed.length === 0) return slots.join(', ').replace(/:/g, '.');
  parsed.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [s, e] of parsed) {
    const last = merged[merged.length - 1];
    if (last && s <= last[1]) {
      last[1] = Math.max(last[1], e);
    } else {
      merged.push([s, e]);
    }
  }
  const fmt = (mins: number) =>
    `${String(Math.floor(mins / 60)).padStart(2, '0')}.${String(mins % 60).padStart(2, '0')}`;
  return merged.map(([s, e]) => `${fmt(s)} - ${fmt(e)}`).join(', ');
}

export function getHallInitials(hallName: string): string {
  const words = hallName
    .trim()
    .split(/\s+/)
    .filter((w) => /[a-zA-Z0-9]/.test(w));
  if (words.length === 0) return 'SP';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .slice(0, 4)
    .map((w) => w[0].toUpperCase())
    .join('');
}

function buildInvoiceNumber(
  booking: ScheduleBooking,
  category: 'membership' | 'regular',
  seqIndex: number,
  hallName: string
): string {
  const initials = getHallInitials(hallName);
  const refIso =
    booking.playDate && /^\d{4}-\d{2}-\d{2}$/.test(booking.playDate)
      ? booking.playDate
      : getLocalIsoDate();
  const [yyyy, mm, dd] = refIso.split('-');
  const typeCode = category === 'membership' ? 'M' : 'R';
  const seqStr = String(seqIndex + 1).padStart(3, '0');
  return `INV/${initials}-${mm}/${typeCode}/${dd}${yyyy}/${seqStr}`;
}

export function groupExtraItems(
  items: InvoiceExtraItem[]
): InvoiceExtraCategoryGroup[] {
  const map = new Map<string, InvoiceExtraItem[]>();
  for (const item of items) {
    const cat = item.category.trim() || 'Tambahan';
    const existing = map.get(cat);
    if (existing) {
      existing.push(item);
    } else {
      map.set(cat, [item]);
    }
  }
  return Array.from(map.entries()).map(([category, groupItems]) => ({
    category,
    items: groupItems,
    subtotal: groupItems.reduce((sum, it) => sum + Math.max(0, it.amount), 0),
  }));
}

export function resolveInvoiceHallName(
  venueSettings: VenueSettings,
  reportTemplate?: ReportTemplateSettings
): string {
  return (
    reportTemplate?.invoiceHallName?.trim() ||
    venueSettings.venueName?.trim() ||
    'SPIL Arena'
  );
}

export function buildInvoiceFromBooking(
  booking: ScheduleBooking,
  venueSettings: VenueSettings,
  seqIndex = 0,
  hallNameOverride?: string
): ComputedInvoice {
  const category: 'membership' | 'regular' =
    booking.scheduleType === 'membership' ? 'membership' : 'regular';
  const slotHours = (venueSettings.slotDurationMinutes || 60) / 60;
  const hourlyRate = venueSettings.hourlyRate || 0;

  const membershipMonth =
    booking.membershipMonth || booking.playDate.slice(0, 7);
  const membershipDays = booking.membershipDays ?? [];
  const rawSessionDays =
    category === 'membership'
      ? countMembershipSessionDays(membershipMonth, membershipDays)
      : 1;
  const sessionDays = Math.max(1, rawSessionDays);

  const lines: InvoiceLineItem[] = booking.courts.map((court) => {
    const slots =
      category === 'regular'
        ? getBookingActiveSlotsForDateCourt(booking, booking.playDate, court)
        : (booking.courtTimeSlots?.[court] ?? booking.timeSlots);
    const activeSlots =
      slots.length > 0
        ? slots
        : (booking.courtTimeSlots?.[court] ?? booking.timeSlots);
    const hoursPerSession = activeSlots.length * slotHours;
    const totalHours = hoursPerSession * sessionDays;

    const dynamicLine =
      category === 'regular' && booking.playDate
        ? calculateCourtDatePrice({
            venue: venueSettings,
            isoDate: booking.playDate,
            courts: [court],
            activeCourtSlots: { [court]: activeSlots },
            scheduleType: 'regular',
          })
        : null;
    const lineGross = dynamicLine
      ? dynamicLine.grossAmount
      : Math.round(hourlyRate * totalHours);
    const unitRate =
      dynamicLine && dynamicLine.totalHours > 0
        ? Math.round(dynamicLine.grossAmount / dynamicLine.totalHours)
        : hourlyRate;

    return {
      court,
      courtDisplay: formatCourtNameClean(court),
      slots: activeSlots,
      timeRangeDot: formatSlotsRangeDot(activeSlots),
      hoursPerSession,
      sessionDays,
      totalHours,
      unitRate,
      lineGross,
    };
  });

  const totalHours = lines.reduce((sum, line) => sum + line.totalHours, 0);
  const subtotal = lines.reduce((sum, line) => sum + line.lineGross, 0);

  const isRescheduleTransfer =
    booking.amount === 0 &&
    booking.notes.trim().toLowerCase().includes('reschedule');

  let discountAmount = 0;
  let discountLabel = '';
  let discountNote = booking.discountNote?.trim() || '';

  if (booking.discountValue && booking.discountValue > 0 && subtotal > 0) {
    const scope: DiscountScope =
      booking.discountScope ??
      (category === 'membership' ? 'per_hour' : 'total');
    const dtype = booking.discountType ?? 'nominal';
    if (scope === 'per_hour') {
      const netHourly = computeNetHourlyRate(
        hourlyRate,
        dtype,
        booking.discountValue
      );
      const netTotal = Math.round(netHourly * totalHours);
      discountAmount = Math.max(0, subtotal - netTotal);
    } else {
      discountAmount =
        dtype === 'percent'
          ? Math.round((subtotal * Math.min(100, booking.discountValue)) / 100)
          : Math.min(subtotal, Math.round(booking.discountValue));
    }
    discountLabel = formatBookingDiscount(dtype, booking.discountValue, scope);
  } else if (
    category === 'membership' &&
    booking.amount === 0 &&
    venueSettings.membershipDiscountValue > 0 &&
    hourlyRate > 0 &&
    totalHours > 0
  ) {
    const netHourly = computeNetHourlyRate(
      hourlyRate,
      venueSettings.membershipDiscountType,
      venueSettings.membershipDiscountValue
    );
    const netTotal = Math.round(netHourly * totalHours);
    discountAmount = Math.max(0, subtotal - netTotal);
    discountLabel = formatBookingDiscount(
      venueSettings.membershipDiscountType,
      venueSettings.membershipDiscountValue,
      'per_hour'
    );
    if (!discountNote) {
      discountNote = 'Diskon standar membership';
    }
  }

  let courtTotal = 0;
  if (isRescheduleTransfer) {
    courtTotal = 0;
  } else if (booking.amount > 0) {
    courtTotal = booking.amount;
    if (subtotal > courtTotal && discountAmount === 0) {
      discountAmount = subtotal - courtTotal;
    }
  } else {
    courtTotal = Math.max(0, subtotal - discountAmount);
  }

  const extraItems = Array.isArray(booking.invoiceItems)
    ? booking.invoiceItems
    : [];
  const extraGroups = groupExtraItems(extraItems);
  const extraTotal = extraGroups.reduce((sum, g) => sum + g.subtotal, 0);
  const totalAmount = courtTotal + extraTotal;

  const issueDate =
    booking.createdAt > 0
      ? (() => {
          const d = new Date(booking.createdAt);
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${y}-${m}-${day}`;
        })()
      : getLocalIsoDate();

  const periodLabel =
    category === 'membership'
      ? `${formatBulanTahun(membershipMonth)}${
          membershipDays.length > 0 ? ` (${membershipDays.join(', ')})` : ''
        }`
      : formatTanggal(booking.playDate);

  const playDateLongLabel =
    category === 'membership'
      ? `Membership ${periodLabel}`
      : formatLongDateWithWeekday(booking.playDate);

  const orderDateLongLabel = formatLongDateWithWeekday(issueDate);
  const isPaid = Boolean(booking.paymentDate && booking.paymentDate.trim());
  const paymentStatusDetailLabel = isPaid
    ? `Lunas pada ${formatShortPaidDate(booking.paymentDate)}`
    : 'Belum Lunas';

  const hallName = hallNameOverride?.trim() || venueSettings.venueName || 'SPIL Arena';

  return {
    invoiceNumber: buildInvoiceNumber(booking, category, seqIndex, hallName),
    booking,
    category,
    issueDate,
    periodLabel,
    playDateLongLabel,
    orderDateLongLabel,
    paymentStatusDetailLabel,
    sessionDays,
    totalHours,
    hourlyRate,
    subtotal,
    discountAmount,
    discountLabel,
    discountNote,
    courtTotal,
    extraItems,
    extraGroups,
    extraTotal,
    totalAmount,
    isPaid,
    isRescheduleTransfer,
    paymentStatusLabel: isPaid ? 'Lunas' : 'Belum Lunas',
    lines,
  };
}

export function buildInvoiceSummaryText(
  invoice: ComputedInvoice,
  venueSettings: VenueSettings,
  reportTemplate?: ReportTemplateSettings,
  customerPhone?: string
): string {
  const { booking } = invoice;
  const hallName = resolveInvoiceHallName(venueSettings, reportTemplate);
  const resolvedPhone = customerPhone?.trim() || booking.customerPhone?.trim() || '-';

  const courtLines = invoice.lines.map((line) => {
    const lineAmount =
      invoice.lines.length === 1
        ? invoice.courtTotal
        : line.lineGross;
    return `- ${invoice.playDateLongLabel} | ${line.courtDisplay} | ${line.timeRangeDot} | ${invoice.paymentStatusDetailLabel} — ${formatRpDotInvoice(lineAmount)}`;
  });

  const parts = [
    `*INVOICE — ${hallName}*`,
    invoice.invoiceNumber,
    `Nama Pemesan : ${booking.bookerName}`,
    `Nama Klub : ${booking.clubName.trim() || '-'}`,
    `No. Telepon : ${resolvedPhone}`,
    `Tgl. Pemesanan : ${invoice.orderDateLongLabel}`,
    '',
    '*Rincian Pembayaran:*',
    ...courtLines,
    `*Total Biaya Sewa Lapangan: ${formatRpDotInvoice(invoice.courtTotal)}*`,
  ];

  for (const grp of invoice.extraGroups) {
    parts.push('', `- *${grp.category}*`);
    for (const item of grp.items) {
      parts.push(`  • ${item.name} — ${formatRpDotInvoice(item.amount)}`);
    }
    parts.push(
      `*Total Pembelian ${grp.category}: ${formatRpDotInvoice(grp.subtotal)}*`
    );
  }

  parts.push('', `*Total Pembayaran: ${formatRpDotInvoice(invoice.totalAmount)}*`);

  if (booking.invoiceExtraNote?.trim()) {
    parts.push(`_${booking.invoiceExtraNote.trim()}_`);
  }

  return parts.join('\n');
}

function getCourtLineDisplayAmount(
  invoice: ComputedInvoice,
  line: InvoiceLineItem
): number {
  if (invoice.lines.length === 1) {
    return invoice.courtTotal;
  }
  if (invoice.subtotal > 0) {
    return Math.round((line.lineGross / invoice.subtotal) * invoice.courtTotal);
  }
  return line.lineGross;
}

export function downloadBookingInvoicePdf(
  invoice: ComputedInvoice,
  venueSettings: VenueSettings,
  reportTemplate: ReportTemplateSettings,
  _userProfile?: UserProfile,
  customerPhone?: string
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const rightX = pageWidth - marginX;
  const contentWidth = pageWidth - marginX * 2;
  const hallName = resolveInvoiceHallName(venueSettings, reportTemplate);
  const resolvedPhone =
    customerPhone?.trim() || invoice.booking.customerPhone?.trim() || '-';

  // Top-left: Uploaded Logo or Styled Hall Branding
  let topLeftBottomY = 26;
  const logoDataUrl = reportTemplate.invoiceLogoDataUrl?.trim();
  if (logoDataUrl && logoDataUrl.startsWith('data:image/')) {
    try {
      const props = doc.getImageProperties(logoDataUrl);
      const maxW = 46;
      const maxH = 17;
      const ratio = Math.min(maxW / props.width, maxH / props.height);
      const drawW = props.width * ratio;
      const drawH = props.height * ratio;
      const imgFmt = logoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(logoDataUrl, imgFmt, marginX, 12, drawW, drawH);
      topLeftBottomY = Math.max(26, 12 + drawH + 3);
    } catch {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(15, 23, 42);
      doc.text(hallName, marginX, 20);
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(15, 23, 42);
    doc.text(hallName, marginX, 19);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      reportTemplate.venueAddress?.trim() || 'Sports Venue & Court Booking',
      marginX,
      24
    );
  }

  // Top-right: Large INVOICE + Structured Invoice Number
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(23);
  doc.setTextColor(10, 10, 10);
  doc.text('INVOICE', rightX, 20, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text(invoice.invoiceNumber, rightX, 27, { align: 'right' });

  // Customer Metadata Block (Aligned Colons)
  let metaY = Math.max(topLeftBottomY + 5, 34);
  const labelX = marginX;
  const colonX = marginX + 28;
  const valX = marginX + 31;

  const metaRows: { label: string; value: string; boldValue?: boolean }[] = [
    {
      label: 'Nama Pemesan',
      value: invoice.booking.bookerName || '-',
      boldValue: true,
    },
    {
      label: 'Nama Klub',
      value: invoice.booking.clubName.trim() || '-',
    },
    {
      label: 'No. Telepon',
      value: resolvedPhone,
    },
    {
      label: 'Tgl. Pemesanan',
      value: invoice.orderDateLongLabel,
    },
  ];

  doc.setFontSize(9.5);
  for (const row of metaRows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(row.label, labelX, metaY);
    doc.text(':', colonX, metaY);
    doc.setFont('helvetica', row.boldValue ? 'bold' : 'normal');
    doc.text(row.value, valX, metaY);
    metaY += 4.8;
  }

  // Section Heading: Rincian Pembayaran
  metaY += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(10, 10, 10);
  doc.text('Rincian Pembayaran', marginX, metaY);
  metaY += 3;

  // Black & Gold Header Bar
  doc.setFillColor(10, 10, 10);
  doc.rect(marginX, metaY, contentWidth, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(250, 204, 21);
  doc.text('Item', marginX + 2.5, metaY + 5.2);
  doc.text('Harga', rightX - 2.5, metaY + 5.2, { align: 'right' });

  let cursorY = metaY + 13;
  const bulletX = marginX + 6;
  const colDateX = marginX + 12;
  const colCourtX = marginX + 54;
  const colTimeX = marginX + 78;
  const colRightBlockX = marginX + 104;
  const rpPrefixX = rightX - 28;

  const ensurePageSpace = (neededMm: number) => {
    if (cursorY + neededMm > pageHeight - 32) {
      doc.addPage();
      cursorY = 20;
    }
  };

  // Helper to print Rp. right-aligned neatly matching Champions layout
  const drawPriceCell = (yPos: number, amount: number, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setTextColor(10, 10, 10);
    doc.text(amount < 0 ? '-Rp.' : 'Rp.', rpPrefixX, yPos);
    const numStr = new Intl.NumberFormat('id-ID').format(
      Math.abs(Math.round(amount))
    );
    doc.text(numStr, rightX - 2, yPos, { align: 'right' });
  };

  // Section 1: Sewa Lapangan Rows
  doc.setFontSize(9);
  for (const line of invoice.lines) {
    ensurePageSpace(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text('-', bulletX, cursorY);
    doc.text(invoice.playDateLongLabel, colDateX, cursorY, { maxWidth: 40 });
    doc.text(line.courtDisplay, colCourtX, cursorY, { maxWidth: 22 });
    doc.text(line.timeRangeDot, colTimeX, cursorY, { maxWidth: 24 });

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(invoice.paymentStatusDetailLabel, colRightBlockX, cursorY);

    doc.setFontSize(9);
    const lineAmt = getCourtLineDisplayAmount(invoice, line);
    drawPriceCell(cursorY, lineAmt, false);
    cursorY += 5.5;
  }

  // Divider + Total Biaya Sewa Lapangan
  cursorY += 1;
  ensurePageSpace(12);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.line(colRightBlockX, cursorY, rightX, cursorY);
  cursorY += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(10, 10, 10);
  doc.text('Total Biaya Sewa Lapangan', colRightBlockX, cursorY);
  drawPriceCell(cursorY, invoice.courtTotal, true);
  cursorY += 8;

  // Section 2+: Grouped Extra Items (Minuman, Shuttlecock, etc.)
  for (const group of invoice.extraGroups) {
    ensurePageSpace(14 + group.items.length * 5.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('-', bulletX, cursorY);
    doc.text(group.category, colDateX, cursorY);

    group.items.forEach((item, idx) => {
      if (idx > 0) {
        ensurePageSpace(6);
      }
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(item.name, colRightBlockX, cursorY, { maxWidth: 46 });
      drawPriceCell(cursorY, item.amount, false);
      cursorY += 5.2;
    });

    cursorY += 0.8;
    ensurePageSpace(10);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.5);
    doc.line(colRightBlockX, cursorY, rightX, cursorY);
    cursorY += 4.8;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(10, 10, 10);
    doc.text(`Total Pembelian ${group.category}`, colRightBlockX, cursorY);
    drawPriceCell(cursorY, group.subtotal, true);
    cursorY += 8;
  }

  // Grand Total: Total Pembayaran
  ensurePageSpace(14);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.65);
  doc.line(colRightBlockX, cursorY, rightX, cursorY);
  cursorY += 5.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(10, 10, 10);
  doc.text('Total Pembayaran', colRightBlockX, cursorY);
  drawPriceCell(cursorY, invoice.totalAmount, true);
  cursorY += 9;

  // Optional Italic Footnote
  const extraNote = invoice.booking.invoiceExtraNote?.trim();
  if (extraNote) {
    ensurePageSpace(10);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    const wrapped = doc.splitTextToSize(
      extraNote.startsWith('*') ? extraNote : `* ${extraNote}`,
      contentWidth
    );
    doc.text(wrapped, marginX, cursorY);
  }

  // Bottom Light-Gray Footer Band matching Champions PDF
  const footerText =
    reportTemplate.invoiceFooterText?.trim() ||
    `Terimakasih sudah memesan dan bermain di ${hallName}.`;
  const footerBandY = pageHeight - 23;
  doc.setFillColor(226, 232, 240);
  doc.rect(marginX, footerBandY, contentWidth, 11, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(footerText, marginX + 4, footerBandY + 7);

  const safeSlug = invoice.booking.bookerName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const cleanFileNo = invoice.invoiceNumber.replace(/[/\\]/g, '-');
  doc.save(`${cleanFileNo}-${safeSlug || 'pelanggan'}.pdf`);
}

export function resizeLogoImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar (PNG, JPG, WebP, atau SVG).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar logo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar logo tidak dapat dimuat.'));
      img.onload = () => {
        const maxWidth = 420;
        const maxHeight = 160;
        const ratio = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
