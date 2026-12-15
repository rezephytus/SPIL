import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoCloudDownloadOutline,
  IoCloudUploadOutline,
  IoDocumentTextOutline,
  IoRefreshOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import {
  PAYMENT_METHODS,
  ScheduleBooking,
  ScheduleType,
  SpilEntry,
} from '../types/spil';
import {
  exportBookingsToCsv,
  exportEntriesToCsv,
  exportEntriesToJson,
  formatBulanTahun,
  formatRupiah,
  formatTanggal,
} from '../utils/format';

interface ReportsViewProps {
  entries: SpilEntry[];
  bookings: ScheduleBooking[];
  onDeleteBooking: (id: string) => void;
  onImportEntries: (imported: SpilEntry[]) => void;
  onResetSample: () => void;
  onClearAll: () => void;
}

const SCHEDULE_FILTER_TABS: { id: 'all' | ScheduleType; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'regular', label: 'Regular' },
  { id: 'membership', label: 'Membership' },
  { id: 'internal', label: 'Internal' },
];

export const ReportsView: React.FC<ReportsViewProps> = ({
  entries,
  bookings,
  onDeleteBooking,
  onImportEntries,
  onResetSample,
  onClearAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scheduleFilter, setScheduleFilter] = useState<'all' | ScheduleType>('all');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(
    null
  );

  const methodStats = useMemo(() => {
    return PAYMENT_METHODS.map((method) => {
      let income = 0;
      let expense = 0;
      let count = 0;
      for (const e of entries) {
        if (e.method === method) {
          count += 1;
          if (e.type === 'income') income += e.amount;
          else expense += e.amount;
        }
      }
      return { method, income, expense, net: income - expense, count };
    });
  }, [entries]);

  const picStats = useMemo(() => {
    const map = new Map<
      string,
      { pic: string; income: number; expense: number; count: number }
    >();
    for (const e of entries) {
      const key = e.pic || 'Petugas Lapangan';
      const cur = map.get(key) ?? { pic: key, income: 0, expense: 0, count: 0 };
      if (e.type === 'income') cur.income += e.amount;
      else cur.expense += e.amount;
      cur.count += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.income - b.expense - (a.income - a.expense)
    );
  }, [entries]);

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.entries)
            ? parsed.entries
            : null;

        if (!list) {
          setStatusMessage({
            type: 'error',
            text: 'Format file JSON tidak valid. Pastikan file berasal dari cadangan SPIL.',
          });
          return;
        }

        const validEntries: SpilEntry[] = list.filter(
          (item: unknown): item is SpilEntry =>
            typeof item === 'object' &&
            item !== null &&
            typeof (item as SpilEntry).title === 'string' &&
            typeof (item as SpilEntry).amount === 'number' &&
            ((item as SpilEntry).type === 'income' ||
              (item as SpilEntry).type === 'expense')
        );

        onImportEntries(validEntries);
        setStatusMessage({
          type: 'success',
          text: `Berhasil memulihkan ${validEntries.length} catatan dari file cadangan.`,
        });
      } catch {
        setStatusMessage({
          type: 'error',
          text: 'Gagal membaca file JSON. Periksa kembali isi berkas Anda.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const filteredBookings = useMemo(() => {
    if (scheduleFilter === 'all') return bookings;
    return bookings.filter((b) => b.scheduleType === scheduleFilter);
  }, [bookings, scheduleFilter]);

  return (
    <div className="space-y-6">
      {/* Pelaporan Jadwal Lapangan */}
      <section className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Rekapitulasi Jadwal Lapangan
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Daftar jadwal Regular, Membership, dan Internal (Nama Klub kosong otomatis tercatat sebagai &ldquo;-&rdquo;)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900/[0.12] dark:bg-slate-950/50 border border-slate-900/10 dark:border-white/10">
              {SCHEDULE_FILTER_TABS.map((tab) => {
                const active = scheduleFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScheduleFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => exportBookingsToCsv(filteredBookings)}
              disabled={filteredBookings.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] hover:opacity-90 text-[var(--spil-accent-fg)] disabled:opacity-40 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <IoDocumentTextOutline className="w-4 h-4 shrink-0" />
              Ekspor Jadwal (CSV)
            </button>
          </div>
        </div>

        {filteredBookings.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
            Belum ada jadwal tercatat pada kategori ini. Tekan tombol &ldquo;+&rdquo; untuk Tambah Jadwal.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-900/10 dark:border-white/10 text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 pr-3 whitespace-nowrap">Tgl Main</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Kategori</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Pemesan</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Nama Klub</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Lapangan</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Jam Main</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Pembayaran</th>
                  <th className="py-2.5 pl-3 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/5 dark:divide-white/5">
                {filteredBookings.map((booking) => {
                  const categoryLabel =
                    booking.scheduleType === 'regular'
                      ? 'Regular'
                      : booking.scheduleType === 'membership'
                        ? 'Membership'
                        : 'Internal';
                  const clubDisplay = booking.clubName.trim() || '-';
                  return (
                    <tr key={booking.id}>
                      <td className="py-3 pr-3 font-mono-tabular text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {booking.scheduleType === 'membership' &&
                        booking.membershipMonth ? (
                          <div className="space-y-0.5">
                            <div className="font-sans font-medium text-slate-900 dark:text-slate-100">
                              {formatBulanTahun(booking.membershipMonth)}
                            </div>
                            {booking.membershipDays &&
                              booking.membershipDays.length > 0 && (
                                <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                                  {booking.membershipDays.join(', ')}
                                </div>
                              )}
                          </div>
                        ) : (
                          formatTanggal(booking.playDate)
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--spil-accent-soft)] text-[var(--spil-accent-text)]">
                          {categoryLabel}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {booking.bookerName}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {clubDisplay}
                      </td>
                      <td className="py-3 px-3 text-slate-800 dark:text-slate-200">
                        {booking.courts.join(', ')}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular text-slate-700 dark:text-slate-300">
                        {booking.courtTimeSlots &&
                        booking.courts.length > 1 &&
                        booking.courts.some(
                          (c) =>
                            (
                              booking.courtTimeSlots?.[c] ?? booking.timeSlots
                            ).join(',') !==
                            (
                              booking.courtTimeSlots?.[booking.courts[0]] ??
                              booking.timeSlots
                            ).join(',')
                        ) ? (
                          <div className="space-y-0.5">
                            {booking.courts.map((c) => (
                              <div key={c} className="whitespace-nowrap">
                                <span className="font-sans text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                  {c}:{' '}
                                </span>
                                <span>
                                  {(
                                    booking.courtTimeSlots?.[c] ??
                                    booking.timeSlots
                                  ).join(', ')}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          booking.timeSlots.join(', ')
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {booking.scheduleType === 'internal' ? (
                          <span className="text-slate-500 dark:text-slate-400">-</span>
                        ) : (
                          <div className="space-y-0.5">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {booking.paymentMethod}
                            </div>
                            <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                              {formatTanggal(booking.paymentDate)}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteBooking(booking.id)}
                          aria-label={`Hapus jadwal ${booking.bookerName}`}
                          className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <IoTrashOutline className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Method & PIC Summary Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="glass-surface rounded-2xl p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Rekapitulasi Metode Pembayaran
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 mb-5">
            Distribusi kas tunai, QRIS, dan transfer bank
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-900/10 dark:border-white/10 text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 pr-3">Metode</th>
                  <th className="py-2.5 px-3 text-right">Pendapatan</th>
                  <th className="py-2.5 px-3 text-right">Pemakaian</th>
                  <th className="py-2.5 pl-3 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/5 dark:divide-white/5">
                {methodStats.map((m) => (
                  <tr key={m.method}>
                    <td className="py-3 pr-3 font-medium text-slate-900 dark:text-slate-100">
                      {m.method}{' '}
                      <span className="text-slate-500 dark:text-slate-400 font-normal">
                        ({m.count})
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[var(--spil-accent-text)]">
                      {formatRupiah(m.income)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-rose-700 dark:text-rose-400">
                      {formatRupiah(m.expense)}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white">
                      {formatRupiah(m.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="glass-surface rounded-2xl p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Rekapitulasi Petugas Lapangan
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 mb-5">
            Akumulasi setoran dan pemakaian per penanggung jawab
          </p>

          {picStats.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              Belum ada catatan petugas.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-900/10 dark:border-white/10 text-slate-600 dark:text-slate-400">
                    <th className="py-2.5 pr-3">Petugas</th>
                    <th className="py-2.5 px-3 text-right">Pendapatan</th>
                    <th className="py-2.5 px-3 text-right">Pemakaian</th>
                    <th className="py-2.5 pl-3 text-right">Selisih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/5 dark:divide-white/5">
                  {picStats.map((p) => (
                    <tr key={p.pic}>
                      <td className="py-3 pr-3 font-medium text-slate-900 dark:text-slate-100">
                        {p.pic}{' '}
                        <span className="text-slate-500 dark:text-slate-400 font-normal">
                          ({p.count})
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-[var(--spil-accent-text)]">
                        {formatRupiah(p.income)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-rose-700 dark:text-rose-400">
                        {formatRupiah(p.expense)}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {formatRupiah(p.income - p.expense)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Export & Backup Section */}
      <section className="glass-surface rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Ekspor Laporan &amp; Cadangan Data Lokal
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Unduh laporan untuk Excel atau simpan cadangan JSON sebelum bermigrasi ke database cloud nanti
          </p>
        </div>

        <AnimatePresence>
          {statusMessage && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className={`px-4 py-3 rounded-xl text-xs font-medium border ${
                statusMessage.type === 'success'
                  ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)]'
                  : 'bg-rose-500/15 border-rose-500/35 text-rose-800 dark:text-rose-300'
              }`}
            >
              {statusMessage.text}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => exportEntriesToCsv(entries)}
            disabled={entries.length === 0}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] hover:opacity-90 text-[var(--spil-accent-fg)] disabled:opacity-40 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <IoDocumentTextOutline className="w-4 h-4 shrink-0" />
            Ekspor Spreadsheet (CSV)
          </button>

          <button
            type="button"
            onClick={() => exportEntriesToJson(entries)}
            disabled={entries.length === 0}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 hover:border-[var(--spil-accent)] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
          >
            <IoCloudDownloadOutline className="w-4 h-4 shrink-0" />
            Unduh Backup (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <IoCloudUploadOutline className="w-4 h-4 shrink-0" />
            Pulihkan Backup (JSON)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileImport}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setConfirmAction('reset')}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <IoRefreshOutline className="w-4 h-4 shrink-0" />
            Muat Contoh Data
          </button>
        </div>

        <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Ingin memulai pembukuan dari nol tanpa data contoh?
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {confirmAction ? (
              <motion.div
                key="confirm-actions"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.14 }}
                className="flex items-center gap-2"
              >
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {confirmAction === 'clear'
                    ? 'Hapus seluruh catatan lokal?'
                    : 'Ganti dengan data contoh awal?'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmAction === 'clear') {
                      onClearAll();
                      setStatusMessage({
                        type: 'success',
                        text: 'Semua catatan lokal telah dikosongkan.',
                      });
                    } else {
                      onResetSample();
                      setStatusMessage({
                        type: 'success',
                        text: 'Data contoh SPIL berhasil dimuat ulang.',
                      });
                    }
                    setConfirmAction(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500 text-white hover:bg-rose-600 cursor-pointer"
                >
                  Ya, Lanjutkan
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  Batal
                </button>
              </motion.div>
            ) : (
              <motion.button
                key="clear-trigger"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                type="button"
                onClick={() => setConfirmAction('clear')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <IoTrashOutline className="w-4 h-4" />
                Kosongkan Semua Catatan
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
};
