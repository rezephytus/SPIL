import React, { useMemo } from 'react';
import {
  IoAddOutline,
  IoLocationOutline,
  IoPersonOutline,
} from 'react-icons/io5';
import { SpilEntry } from '../types/spil';
import { formatRupiah, formatTanggal } from '../utils/format';

interface LocationsViewProps {
  entries: SpilEntry[];
  onAddNew: () => void;
}

export const LocationsView: React.FC<LocationsViewProps> = ({
  entries,
  onAddNew,
}) => {
  const locationSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        location: string;
        income: number;
        expense: number;
        count: number;
        lastDate: string;
        pics: Set<string>;
      }
    >();

    for (const e of entries) {
      const existing = map.get(e.location) ?? {
        location: e.location,
        income: 0,
        expense: 0,
        count: 0,
        lastDate: e.date,
        pics: new Set<string>(),
      };

      if (e.type === 'income') existing.income += e.amount;
      else existing.expense += e.amount;

      existing.count += 1;
      if (e.date > existing.lastDate) existing.lastDate = e.date;
      if (e.pic) existing.pics.add(e.pic);
      map.set(e.location, existing);
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        net: item.income - item.expense,
        ratio:
          item.income > 0 ? Math.round((item.expense / item.income) * 100) : 0,
        picList: Array.from(item.pics),
      }))
      .sort((a, b) => b.net - a.net);
  }, [entries]);

  if (locationSummaries.length === 0) {
    return (
      <section className="glass-surface rounded-2xl p-12 text-center">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
          Belum ada data lokasi lapangan
        </p>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 mb-4">
          Tambahkan transaksi lapangan untuk memantau performa pendapatan dan pemakaian di setiap area.
        </p>
        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] hover:opacity-90 text-[var(--spil-accent-fg)] transition-opacity cursor-pointer"
        >
          <IoAddOutline className="w-4 h-4" />
          Catat Transaksi Pertama
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {locationSummaries.map((loc) => {
          const totalFlow = loc.income + loc.expense;
          const incomeShare =
            totalFlow > 0 ? Math.round((loc.income / totalFlow) * 100) : 50;

          return (
            <article
              key={loc.location}
              className="glass-surface rounded-2xl p-5 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[var(--spil-accent-soft)] text-[var(--spil-accent-text)] flex items-center justify-center shrink-0">
                      <IoLocationOutline className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {loc.location}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {loc.count} transaksi · Terakhir {formatTanggal(loc.lastDate)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Progress comparison bar */}
                <div className="mt-4 space-y-1.5">
                  <div className="h-2 w-full rounded-full bg-rose-500/35 overflow-hidden flex">
                    <div
                      className="h-full bg-[var(--spil-accent)]"
                      style={{ width: `${incomeShare}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                    <span>Porsi Pendapatan {incomeShare}%</span>
                    <span>Rasio Pemakaian {loc.ratio}%</span>
                  </div>
                </div>

                {/* Numeric breakdown */}
                <div className="mt-4 pt-4 border-t border-slate-900/10 dark:border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400">
                      Pendapatan
                    </span>
                    <span className="font-mono-tabular font-medium text-[var(--spil-accent-text)]">
                      {formatRupiah(loc.income)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400">
                      Pemakaian
                    </span>
                    <span className="font-mono-tabular font-medium text-rose-700 dark:text-rose-400">
                      {formatRupiah(loc.expense)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-900/5 dark:border-white/5">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Saldo Bersih
                    </span>
                    <span
                      className={`font-mono-tabular font-bold ${
                        loc.net >= 0
                          ? 'text-slate-900 dark:text-white'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatRupiah(loc.net)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <IoPersonOutline className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  Petugas: {loc.picList.join(', ') || '-'}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
