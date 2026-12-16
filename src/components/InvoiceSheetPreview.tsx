import React from 'react';
import { ComputedInvoice, formatRpDotInvoice } from '../utils/invoicePdf';

interface InvoiceSheetPreviewProps {
  invoice: ComputedInvoice;
  hallName: string;
  logoDataUrl?: string;
  venueAddress?: string;
  customerPhone?: string;
  footerText?: string;
}

function getCourtLineDisplayAmount(
  invoice: ComputedInvoice,
  lineGross: number
): number {
  if (invoice.lines.length === 1) {
    return invoice.courtTotal;
  }
  if (invoice.subtotal > 0) {
    return Math.round((lineGross / invoice.subtotal) * invoice.courtTotal);
  }
  return lineGross;
}

export const InvoiceSheetPreview: React.FC<InvoiceSheetPreviewProps> = ({
  invoice,
  hallName,
  logoDataUrl,
  venueAddress,
  customerPhone,
  footerText,
}) => {
  const resolvedPhone =
    customerPhone?.trim() || invoice.booking.customerPhone?.trim() || '-';
  const resolvedFooter =
    footerText?.trim() ||
    `Terimakasih sudah memesan dan bermain di ${hallName}.`;

  return (
    <div className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-md overflow-hidden text-[11px] sm:text-xs">
      <div className="p-4 sm:p-6 space-y-5">
        {/* Header: Top-left Logo / Hall Name + Top-right INVOICE & Invoice Number */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            {logoDataUrl ? (
              <div className="space-y-1">
                <img
                  src={logoDataUrl}
                  alt={hallName}
                  className="max-h-12 sm:max-h-14 w-auto object-contain"
                />
                <div className="text-[10.5px] font-semibold text-slate-700 truncate">
                  {hallName}
                </div>
              </div>
            ) : (
              <div>
                <div className="font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-950">
                  {hallName}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">
                  {venueAddress?.trim() || 'Sports Venue & Court Booking'}
                </div>
              </div>
            )}
          </div>

          <div className="text-right shrink-0">
            <div className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 leading-none">
              INVOICE
            </div>
            <div className="mt-1.5 text-[10.5px] sm:text-[11px] font-mono-tabular text-slate-800">
              {invoice.invoiceNumber}
            </div>
          </div>
        </div>

        {/* Customer Metadata Block */}
        <div className="grid grid-cols-[100px_10px_1fr] gap-y-0.5 text-[11px] text-slate-900">
          <span className="text-slate-700">Nama Pemesan</span>
          <span>:</span>
          <span className="font-bold">{invoice.booking.bookerName || '-'}</span>

          <span className="text-slate-700">Nama Klub</span>
          <span>:</span>
          <span>{invoice.booking.clubName.trim() || '-'}</span>

          <span className="text-slate-700">No. Telepon</span>
          <span>:</span>
          <span className="font-mono-tabular">{resolvedPhone}</span>

          <span className="text-slate-700">Tgl. Pemesanan</span>
          <span>:</span>
          <span>{invoice.orderDateLongLabel}</span>
        </div>

        {/* Section Heading */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-950">
            Rincian Pembayaran
          </div>

          {/* Black & Gold Table Header Bar */}
          <div className="bg-neutral-950 text-yellow-400 px-3 py-1.5 flex items-center justify-between font-bold text-[11px]">
            <span>Item</span>
            <span>Harga</span>
          </div>

          {/* Court Rental Items */}
          <div className="space-y-1.5 pt-1">
            {invoice.lines.map((line) => {
              const lineAmount = getCourtLineDisplayAmount(
                invoice,
                line.lineGross
              );
              return (
                <div
                  key={line.court}
                  className="grid grid-cols-12 gap-1.5 items-baseline text-[10.5px] px-1"
                >
                  <div className="col-span-6 sm:col-span-6 flex items-baseline gap-2 min-w-0">
                    <span className="text-slate-700 shrink-0">-</span>
                    <span className="truncate">{invoice.playDateLongLabel}</span>
                    <span className="shrink-0 font-medium text-slate-800">
                      {line.courtDisplay}
                    </span>
                    <span className="shrink-0 font-mono-tabular text-slate-700">
                      {line.timeRangeDot}
                    </span>
                  </div>
                  <div className="col-span-3 sm:col-span-3 italic text-[10px] text-slate-400 truncate">
                    {invoice.paymentStatusDetailLabel}
                  </div>
                  <div className="col-span-3 sm:col-span-3 text-right font-mono-tabular text-slate-900 whitespace-nowrap">
                    {formatRpDotInvoice(lineAmount)}
                  </div>
                </div>
              );
            })}

            {/* Total Biaya Sewa Lapangan */}
            <div className="grid grid-cols-12 gap-1.5 items-baseline px-1 pt-1">
              <div className="col-span-6" />
              <div className="col-span-6 border-t border-slate-900 pt-1 flex items-baseline justify-between gap-2 font-bold text-[11px]">
                <span>Total Biaya Sewa Lapangan</span>
                <span className="font-mono-tabular whitespace-nowrap">
                  {formatRpDotInvoice(invoice.courtTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Extra Item Categories (Minuman, Shuttlecock, etc.) */}
          {invoice.extraGroups.map((group) => (
            <div key={group.category} className="space-y-1 pt-2">
              {group.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="grid grid-cols-12 gap-1.5 items-baseline text-[10.5px] px-1"
                >
                  <div className="col-span-6 flex items-baseline gap-2 min-w-0">
                    {idx === 0 ? (
                      <>
                        <span className="text-slate-700 shrink-0">-</span>
                        <span className="font-medium text-slate-900 truncate">
                          {group.category}
                        </span>
                      </>
                    ) : null}
                  </div>
                  <div className="col-span-3 text-slate-800 truncate">
                    {item.name}
                  </div>
                  <div className="col-span-3 text-right font-mono-tabular text-slate-900 whitespace-nowrap">
                    {formatRpDotInvoice(item.amount)}
                  </div>
                </div>
              ))}

              <div className="grid grid-cols-12 gap-1.5 items-baseline px-1 pt-1">
                <div className="col-span-6" />
                <div className="col-span-6 border-t border-slate-900 pt-1 flex items-baseline justify-between gap-2 font-bold text-[11px]">
                  <span>Total Pembelian {group.category}</span>
                  <span className="font-mono-tabular whitespace-nowrap">
                    {formatRpDotInvoice(group.subtotal)}
                  </span>
                </div>
              </div>
            </div>
          ))}

          {/* Grand Total Pembayaran */}
          <div className="grid grid-cols-12 gap-1.5 items-baseline px-1 pt-2">
            <div className="col-span-6" />
            <div className="col-span-6 border-t-2 border-slate-950 pt-1.5 flex items-baseline justify-between gap-2 font-extrabold text-xs text-slate-950">
              <span>Total Pembayaran</span>
              <span className="font-mono-tabular whitespace-nowrap">
                {formatRpDotInvoice(invoice.totalAmount)}
              </span>
            </div>
          </div>

          {/* Optional Italic Footnote */}
          {invoice.booking.invoiceExtraNote?.trim() && (
            <div className="pt-2 text-[10.5px] italic text-slate-700">
              {invoice.booking.invoiceExtraNote.trim().startsWith('*')
                ? invoice.booking.invoiceExtraNote.trim()
                : `* ${invoice.booking.invoiceExtraNote.trim()}`}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Light Gray Footer Bar */}
      <div className="mx-4 sm:mx-6 mb-4 sm:mb-6 px-3 py-2 bg-slate-200 text-slate-900 text-[10.5px] font-medium">
        {resolvedFooter}
      </div>
    </div>
  );
};
