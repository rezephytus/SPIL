import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoAddOutline,
  IoCloseOutline,
  IoCreateOutline,
  IoDownloadOutline,
  IoSearchOutline,
  IoSwapVerticalOutline,
  IoTrashOutline,
  IoTrendingDownOutline,
  IoTrendingUpOutline,
} from 'react-icons/io5';
import { EntryType, SpilEntry } from '../types/spil';
import {
  exportEntriesToCsv,
  formatRupiah,
  formatTanggal,
  getLocalIsoDate,
} from '../utils/format';
import { GlassDropdown } from './GlassDropdown';

interface LedgerViewProps {
  entries: SpilEntry[];
  onAddNew: () => void;
  onEditEntry: (entry: SpilEntry) => void;
  onDeleteEntry: (id: string) => void;
}

export const LedgerView: React.FC<LedgerViewProps> = ({
  entries,
  onAddNew,
  onEditEntry,
  onDeleteEntry,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | EntryType>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const locations = useMemo(() => {
    return Array.from(new Set(entries.map((e) => e.location))).sort();
  }, [entries]);

  const locationOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Lokasi' },
      ...locations.map((loc) => ({ value: loc, label: loc })),
    ],
    [locations]
  );

  const dateOptions = [
    { value: 'all', label: 'Semua Tanggal' },
    { value: 'today', label: 'Hari Ini' },
    { value: '7d', label: '7 Hari Terakhir' },
    { value: '30d', label: '30 Hari Terakhir' },
  ];

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const today = getLocalIsoDate(0);
    const min7 = getLocalIsoDate(-6);
    const min30 = getLocalIsoDate(-29);

    return entries
      .filter((e) => {
        if (typeFilter !== 'all' && e.type !== typeFilter) return false;
        if (locationFilter !== 'all' && e.location !== locationFilter) return false;
        if (dateFilter === 'today' && e.date !== today) return false;
        if (dateFilter === '7d' && e.date < min7) return false;
        if (dateFilter === '30d' && e.date < min30) return false;
        if (q) {
          const hay =
            `${e.title} ${e.category} ${e.location} ${e.pic} ${e.method} ${e.notes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'amount') {
          return sortDir === 'desc' ? b.amount - a.amount : a.amount - b.amount;
        }
        const cmp = a.date.localeCompare(b.date) || a.createdAt - b.createdAt;
        return sortDir === 'desc' ? -cmp : cmp;
      });
  }, [entries, search, typeFilter, locationFilter, dateFilter, sortBy, sortDir]);

  const filteredTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const item of filteredEntries) {
      if (item.type === 'income') income += item.amount;
      else expense += item.amount;
    }
    return { income, expense, net: income - expense };
  }, [filteredEntries]);

  const toggleSort = (col: 'date' | 'amount') => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section className="glass-surface relative z-20 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Segmented Type Filter with smooth sliding pill */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/10 dark:border-white/10">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'income', label: 'Pendapatan' },
                { id: 'expense', label: 'Pemakaian' },
              ] as const
            ).map((tab) => {
              const active = typeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`relative px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[var(--spil-accent-fg)] font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="ledger-type-pill"
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-lg bg-[var(--spil-accent)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Search + GlassDropdowns + CSV */}
          <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <IoSearchOutline className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari keterangan, lokasi, petugas..."
                className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <IoCloseOutline className="w-4 h-4" />
                </button>
              )}
            </div>

            <GlassDropdown
              value={locationFilter}
              options={locationOptions}
              onChange={setLocationFilter}
              ariaLabel="Filter lokasi"
              className="min-w-[148px]"
            />

            <GlassDropdown
              value={dateFilter}
              options={dateOptions}
              onChange={(val) =>
                setDateFilter(val as 'all' | 'today' | '7d' | '30d')
              }
              ariaLabel="Filter rentang waktu"
              className="min-w-[148px]"
            />

            <button
              type="button"
              onClick={() => exportEntriesToCsv(filteredEntries)}
              disabled={filteredEntries.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <IoDownloadOutline className="w-4 h-4" />
              Unduh CSV
            </button>
          </div>
        </div>

        {/* Filtered Subtotal Summary */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-900/10 dark:border-white/10 text-xs">
          <span className="text-slate-600 dark:text-slate-400 tabular-nums">
            Menampilkan{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {filteredEntries.length}
            </strong>{' '}
            dari {entries.length} catatan
          </span>
          <div className="flex flex-wrap items-center gap-5 font-mono-tabular">
            <span className="text-[var(--spil-accent-text)]">
              Pendapatan: {formatRupiah(filteredTotals.income)}
            </span>
            <span className="text-rose-700 dark:text-rose-400">
              Pemakaian: {formatRupiah(filteredTotals.expense)}
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              Saldo Filter: {formatRupiah(filteredTotals.net)}
            </span>
          </div>
        </div>
      </section>

      {/* Ledger Table */}
      <section className="glass-surface relative z-10 rounded-2xl overflow-hidden">
        {filteredEntries.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Tidak ada catatan yang sesuai filter
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 mb-4">
              Ubah kata kunci pencarian, pilih lokasi lain, atau tambahkan catatan baru.
            </p>
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] hover:opacity-90 text-[var(--spil-accent-fg)] transition-opacity cursor-pointer"
            >
              <IoAddOutline className="w-4 h-4" />
              Catat Transaksi Baru
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-900/10 dark:border-white/10 text-[12px] font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-3.5 px-6">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Tanggal
                      <IoSwapVerticalOutline className="w-3.5 h-3.5" />
                    </button>
                  </th>
                  <th className="py-3.5 px-4">Keterangan &amp; Catatan</th>
                  <th className="py-3.5 px-4">Lokasi Lapangan</th>
                  <th className="py-3.5 px-4">Petugas</th>
                  <th className="py-3.5 px-4">Tipe</th>
                  <th className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer ml-auto"
                    >
                      Nominal
                      <IoSwapVerticalOutline className="w-3.5 h-3.5" />
                    </button>
                  </th>
                  <th className="py-3.5 px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/5 dark:divide-white/5 text-sm">
                <AnimatePresence initial={false}>
                  {filteredEntries.map((entry) => (
                    <motion.tr
                      key={entry.id}
                      layout
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 px-6 font-mono-tabular text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap align-top">
                        {formatTanggal(entry.date)}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {entry.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {entry.category} · {entry.method}
                          {entry.notes ? ` — ${entry.notes}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap align-top">
                        {entry.location}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap align-top">
                        {entry.pic}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap align-top">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            entry.type === 'income'
                              ? 'text-[var(--spil-accent-text)]'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {entry.type === 'income' ? (
                            <IoTrendingUpOutline className="w-4 h-4" />
                          ) : (
                            <IoTrendingDownOutline className="w-4 h-4" />
                          )}
                          {entry.type === 'income' ? 'Pendapatan' : 'Pemakaian'}
                        </span>
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono-tabular font-semibold whitespace-nowrap align-top ${
                          entry.type === 'income'
                            ? 'text-[var(--spil-accent-text)]'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {entry.type === 'income' ? '+' : '-'}
                        {formatRupiah(entry.amount)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap align-top">
                        <AnimatePresence mode="wait" initial={false}>
                          {confirmDeleteId === entry.id ? (
                            <motion.div
                              key="confirm"
                              initial={{ opacity: 0, scale: 0.94 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.94 }}
                              transition={{ duration: 0.14 }}
                              className="inline-flex items-center gap-1.5"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteEntry(entry.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500 text-white hover:bg-rose-600 cursor-pointer"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
                              >
                                Batal
                              </button>
                            </motion.div>
                          ) : (
                            <motion.div
                              key="actions"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.12 }}
                              className="inline-flex items-center gap-1"
                            >
                              <button
                                type="button"
                                onClick={() => onEditEntry(entry)}
                                aria-label={`Ubah ${entry.title}`}
                                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                              >
                                <IoCreateOutline className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(entry.id)}
                                aria-label={`Hapus ${entry.title}`}
                                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              >
                                <IoTrashOutline className="w-4 h-4" />
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
