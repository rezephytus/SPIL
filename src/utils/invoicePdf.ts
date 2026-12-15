import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DiscountScope,
  ReportTemplateSettings,
  ScheduleBooking,
  UserProfile,
  VenueSettings,
} from '../types/spil';
import {
  computeNetHourlyRate,
  countMembershipSessionDays,
  formatBookingDiscount,
  formatBulanTahun,
  formatRupiah,
  formatTanggal,
  getBookingActiveSlotsForDateCourt,
  getLocalIsoDate,
} from './format';

export interface InvoiceLineItem {
  court: string;
  slots: string[];
  hoursPerSession: number;
  sessionDays: number;
  totalHours: number;
  unitRate: number;
  lineGross: number;
}

export interface ComputedInvoice {
  invoiceNumber: string;
  booking: ScheduleBooking;
  category: 'membership' | 'regular';
  issueDate: string;
  periodLabel: string;
  sessionDays: number;
  totalHours: number;
  hourlyRate: number;
  subtotal: number;
  discountAmount: number;
  discountLabel: string;
  discountNote: string;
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

function buildInvoiceNumber(
  booking: ScheduleBooking,
  category: 'membership' | 'regular',
  seqIndex: number
): string {
  const prefix = category === 'membership' ? 'INV-MBR' : 'INV-REG';
  const datePart =
    category === 'membership'
      ? (booking.membershipMonth || booking.playDate.slice(0, 7)).replace(
          /-/g,
          ''
        )
      : booking.playDate.replace(/-/g, '');
  const seqStr = String(seqIndex + 1).padStart(3, '0');
  const tail = booking.id
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(-3)
    .toUpperCase();
  return `${prefix}-${datePart}-${seqStr}${tail ? `-${tail}` : ''}`;
}

export function buildInvoiceFromBooking(
  booking: ScheduleBooking,
  venueSettings: VenueSettings,
  seqIndex = 0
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
    const lineGross = Math.round(hourlyRate * totalHours);

    return {
      court,
      slots: activeSlots,
      hoursPerSession,
      sessionDays,
      totalHours,
      unitRate: hourlyRate,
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

  let totalAmount = 0;
  if (isRescheduleTransfer) {
    totalAmount = 0;
  } else if (booking.amount > 0) {
    totalAmount = booking.amount;
    if (subtotal > totalAmount && discountAmount === 0) {
      discountAmount = subtotal - totalAmount;
    }
  } else {
    totalAmount = Math.max(0, subtotal - discountAmount);
  }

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

  const isPaid = Boolean(booking.paymentDate && booking.paymentDate.trim());

  return {
    invoiceNumber: buildInvoiceNumber(booking, category, seqIndex),
    booking,
    category,
    issueDate,
    periodLabel,
    sessionDays,
    totalHours,
    hourlyRate,
    subtotal,
    discountAmount,
    discountLabel,
    discountNote,
    totalAmount,
    isPaid,
    isRescheduleTransfer,
    paymentStatusLabel: isPaid ? 'Lunas' : 'Belum Lunas',
    lines,
  };
}

export function buildInvoiceSummaryText(
  invoice: ComputedInvoice,
  venueSettings: VenueSettings
): string {
  const { booking } = invoice;
  const venueName = venueSettings.venueName || 'SPIL Arena';
  const lineTexts = invoice.lines.map(
    (line) =>
      `• ${line.court}: ${line.slots.join(', ')} (${line.totalHours} jam) — ${formatRupiah(line.lineGross)}`
  );

  const parts = [
    `*INVOICE ${invoice.category === 'membership' ? 'MEMBERSHIP' : 'REGULAR BOOK'} — ${venueName}*`,
    `No. Invoice: ${invoice.invoiceNumber}`,
    `Status: ${invoice.paymentStatusLabel}`,
    `Pemesan: ${booking.bookerName}${booking.clubName.trim() ? ` (${booking.clubName.trim()})` : ''}`,
    `Jadwal: ${invoice.periodLabel}`,
    '',
    '*Rincian Lapangan:*',
    ...lineTexts,
    '',
    `Subtotal: ${formatRupiah(invoice.subtotal)}`,
  ];

  if (invoice.discountAmount > 0) {
    parts.push(
      `Diskon${invoice.discountLabel ? ` (${invoice.discountLabel})` : ''}: -${formatRupiah(invoice.discountAmount)}`
    );
  }

  parts.push(`*Total Tagihan: ${formatRupiah(invoice.totalAmount)}*`);
  parts.push(
    `Metode: ${booking.paymentMethod || '-'}${
      booking.paymentDate
        ? ` · Dibayar ${formatTanggal(booking.paymentDate)}`
        : ''
    }`
  );

  if (booking.notes.trim()) {
    parts.push(`Catatan: ${booking.notes.trim()}`);
  }

  return parts.join('\n');
}

export function downloadBookingInvoicePdf(
  invoice: ComputedInvoice,
  venueSettings: VenueSettings,
  reportTemplate: ReportTemplateSettings,
  userProfile: UserProfile
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const venueName = venueSettings.venueName || 'SPIL Arena';
  const venueAddress =
    reportTemplate.venueAddress?.trim() ||
    'Sistem Pencatatan Income & Jadwal Lapangan';

  // Top Accent Header Bar
  doc.setFillColor(24, 134, 212);
  doc.rect(0, 0, pageWidth, 4, 'F');

  // Left: Venue Info
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(venueName, marginX, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(venueAddress, marginX, 24);
  if (userProfile.phone || userProfile.email) {
    const contactLine = [userProfile.phone, userProfile.email]
      .filter(Boolean)
      .join(' · ');
    doc.text(contactLine, marginX, 29);
  }

  // Right: INVOICE Title + Badge
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('INVOICE', pageWidth - marginX, 18, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(24, 134, 212);
  doc.text(
    invoice.category === 'membership' ? 'PAKET MEMBERSHIP' : 'REGULAR BOOK',
    pageWidth - marginX,
    24,
    { align: 'right' }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`No: ${invoice.invoiceNumber}`, pageWidth - marginX, 29, {
    align: 'right',
  });

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(marginX, 35, pageWidth - marginX, 35);

  // Bill To & Invoice Metadata Box
  const metaTop = 42;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(marginX, metaTop, contentWidth, 32, 2.5, 2.5, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, metaTop, contentWidth, 32, 2.5, 2.5, 'S');

  // Left block: Ditagihkan Kepada
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('DITAGIHKAN KEPADA', marginX + 5, metaTop + 7);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.booking.bookerName, marginX + 5, metaTop + 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    invoice.booking.clubName.trim()
      ? `Klub / Komunitas: ${invoice.booking.clubName.trim()}`
      : 'Pelanggan Individu',
    marginX + 5,
    metaTop + 20
  );
  doc.text(`Periode / Jadwal: ${invoice.periodLabel}`, marginX + 5, metaTop + 26);

  // Right block: Info Pembayaran
  const rightMetaX = marginX + contentWidth / 2 + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('DETAIL PEMBAYARAN', rightMetaX, metaTop + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `Tanggal Terbit: ${formatTanggal(invoice.issueDate)}`,
    rightMetaX,
    metaTop + 14
  );
  doc.text(
    `Metode Bayar: ${invoice.booking.paymentMethod || '-'}`,
    rightMetaX,
    metaTop + 20
  );

  doc.setFont('helvetica', 'bold');
  if (invoice.isPaid) {
    doc.setTextColor(22, 163, 74);
    doc.text(
      `Status: LUNAS (${formatTanggal(invoice.booking.paymentDate)})`,
      rightMetaX,
      metaTop + 26
    );
  } else {
    doc.setTextColor(217, 119, 6);
    doc.text('Status: BELUM LUNAS', rightMetaX, metaTop + 26);
  }

  // Table Rincian Item
  const tableRows = invoice.lines.map((line, idx) => [
    String(idx + 1),
    line.court,
    line.slots.join(', '),
    invoice.category === 'membership'
      ? `${line.sessionDays} hari (${line.totalHours} jam)`
      : `${line.totalHours} jam`,
    line.unitRate > 0 ? formatRupiah(line.unitRate) : '-',
    formatRupiah(line.lineGross),
  ]);

  autoTable(doc, {
    startY: metaTop + 39,
    margin: { left: marginX, right: marginX },
    head: [['No', 'Lapangan', 'Jam Main', 'Durasi', 'Tarif/Jam', 'Subtotal']],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [24, 134, 212],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'left',
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [30, 41, 59],
      cellPadding: 3.2,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 11 },
      1: { cellWidth: 30, fontStyle: 'bold' },
      2: { cellWidth: 50 },
      3: { halign: 'center', cellWidth: 28 },
      4: { halign: 'right', cellWidth: 28 },
      5: { halign: 'right', cellWidth: 31, fontStyle: 'bold' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  const docWithAutoTable = doc as jsPDF & {
    lastAutoTable?: { finalY: number };
  };
  const afterTableY = (docWithAutoTable.lastAutoTable?.finalY ?? 120) + 8;

  // Summary Totals Box (Right aligned)
  const summaryWidth = 78;
  const summaryX = pageWidth - marginX - summaryWidth;
  let currentY = afterTableY;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal', summaryX, currentY);
  doc.setTextColor(15, 23, 42);
  doc.text(formatRupiah(invoice.subtotal), pageWidth - marginX, currentY, {
    align: 'right',
  });
  currentY += 6;

  if (invoice.discountAmount > 0) {
    doc.setTextColor(22, 163, 74);
    const discTitle = invoice.discountLabel
      ? `Diskon (${invoice.discountLabel})`
      : 'Diskon';
    doc.text(discTitle, summaryX, currentY);
    doc.text(
      `-${formatRupiah(invoice.discountAmount)}`,
      pageWidth - marginX,
      currentY,
      { align: 'right' }
    );
    currentY += 6;
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(summaryX, currentY, pageWidth - marginX, currentY);
  currentY += 6;

  doc.setFillColor(24, 134, 212);
  doc.roundedRect(summaryX - 3, currentY - 4.5, summaryWidth + 3, 10, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text('TOTAL TAGIHAN', summaryX, currentY + 2);
  doc.text(
    formatRupiah(invoice.totalAmount),
    pageWidth - marginX - 1.5,
    currentY + 2,
    { align: 'right' }
  );

  // Notes on the left side beside summary
  let noteY = afterTableY;
  if (invoice.discountNote || invoice.booking.notes.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('Catatan:', marginX, noteY);
    noteY += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(100, 116, 139);
    const noteLines: string[] = [];
    if (invoice.discountNote) {
      noteLines.push(`Promo/Diskon: ${invoice.discountNote}`);
    }
    if (invoice.booking.notes.trim()) {
      noteLines.push(invoice.booking.notes.trim());
    }
    const wrapped = doc.splitTextToSize(noteLines.join('\n'), 86);
    doc.text(wrapped, marginX, noteY);
  }

  // Signature & Footer
  const footerY = Math.max(currentY + 26, 240);
  if (reportTemplate.showSignatures) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      reportTemplate.signatureLeftLabel || 'Kasir / Admin',
      marginX + 20,
      footerY,
      { align: 'center' }
    );
    doc.text('Pelanggan / Pemesan', pageWidth - marginX - 24, footerY, {
      align: 'center',
    });

    doc.setDrawColor(203, 213, 225);
    doc.line(marginX, footerY + 20, marginX + 42, footerY + 20);
    doc.line(
      pageWidth - marginX - 46,
      footerY + 20,
      pageWidth - marginX,
      footerY + 20
    );
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    reportTemplate.footerNote ||
      'Terima kasih telah bermain bersama kami. Dokumen invoice sah dicetak dari sistem SPIL.',
    pageWidth / 2,
    285,
    { align: 'center' }
  );

  const safeSlug = invoice.booking.bookerName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`${invoice.invoiceNumber}-${safeSlug || 'pelanggan'}.pdf`);
}
