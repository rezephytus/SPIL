import React, { useEffect, useMemo, useRef, useState } from 'react';
import { animate, AnimatePresence, motion } from 'motion/react';
import {
  IoArrowDownCircleOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
} from 'react-icons/io5';
import { ScheduleBooking, SpilEntry } from '../types/spil';
import {
  formatRupiah,
  formatTanggalPendek,
  getChartWeekDates,
} from '../utils/format';
import { CashflowChart, PeriodMode } from './CashflowChart';
import { GlassPeriodPicker } from './GlassPeriodPicker';
import { UpcomingReservations } from './UpcomingReservations';

interface OverviewViewProps {
  entries: SpilEntry[];
  bookings?: ScheduleBooking[];
  period?: PeriodMode;
  periodOffset?: number;
  onChangePeriod?: (nextPeriod: PeriodMode) => void;
  onChangePeriodOffset?: (nextOffset: number) => void;
}

function formatPercentDelta(
  current: number,
  previous: number,
  periodLabel: 'Bulan Lalu' | 'Minggu Lalu'
): string {
  if (previous <= 0) {
    return `00,00% dari ${periodLabel}`;
  }
  const delta = ((current - previous) / previous) * 100;
  const sign = delta > 0 ? '+' : delta < 0 ? '-' : '';
  const abs = Math.abs(delta);
  const [intPart, decPart] = abs.toFixed(2).split('.');
  const paddedInt = intPart.padStart(2, '0');
  return `${sign}${paddedInt},${decPart}% dari ${periodLabel}`;
}

const AnimatedRupiah: React.FC<{ value: number }> = ({ value }) => {
  const [displayValue, setDisplayValue] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const from = currentRef.current;
    if (from === value) return;
    const controls = animate(from, value, {
      duration: 0.34,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        const rounded = Math.round(latest);
        currentRef.current = rounded;
        setDisplayValue(rounded);
      },
      onComplete: () => {
        currentRef.current = value;
        setDisplayValue(value);
      },
    });
    return () => controls.stop();
  }, [value]);

  return <>{formatRupiah(displayValue)}</>;
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  entries,
  bookings = [],
  period: controlledPeriod,
  periodOffset: controlledPeriodOffset,
  onChangePeriod,
  onChangePeriodOffset,
}) => {
  const [internalPeriod, setInternalPeriod] = useState<PeriodMode>('monthly');
  const [internalPeriodOffset, setInternalPeriodOffset] = useState<number>(0);
  const [transitionDir, setTransitionDir] = useState<number>(0);

  const period = controlledPeriod ?? internalPeriod;
  const periodOffset = controlledPeriodOffset ?? internalPeriodOffset;

  const setPeriod = (next: PeriodMode) => {
    if (onChangePeriod) onChangePeriod(next);
    else setInternalPeriod(next);
  };

  const setPeriodOffset = (next: number) => {
    if (onChangePeriodOffset) onChangePeriodOffset(next);
    else setInternalPeriodOffset(next);
  };

  const handleChangePeriod = (nextPeriod: PeriodMode) => {
    if (nextPeriod === period) return;
    setTransitionDir(nextPeriod === 'monthly' ? 1 : -1);
    setPeriod(nextPeriod);
    setPeriodOffset(0);
  };

  const handleSelectOffset = (nextOffset: number) => {
    const clamped = Math.min(0, nextOffset);
    if (clamped === periodOffset) return;
    setTransitionDir(clamped > periodOffset ? 1 : -1);
    setPeriodOffset(clamped);
  };

  const periodRangeLabel = useMemo(() => {
    if (period === 'weekly') {
      const weekDates = getChartWeekDates(periodOffset);
      const startIso = weekDates[0];
      const endIso = weekDates[weekDates.length - 1];
      return `${formatTanggalPendek(startIso)} – ${formatTanggalPendek(endIso)}`;
    }
    const now = new Date();
    const target = new Date(
      now.getFullYear(),
      now.getMonth() + periodOffset,
      1
    );
    return new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric',
    }).format(target);
  }, [period, periodOffset]);

  const stats = useMemo(() => {
    const now = new Date();
    let targetYear = now.getFullYear();
    let targetMonth = now.getMonth() + periodOffset;

    if (period === 'weekly') {
      const weekDates = getChartWeekDates(periodOffset);
      const [wy, wm] = weekDates[0].split('-').map(Number);
      if (!isNaN(wy) && !isNaN(wm)) {
        targetYear = wy;
        targetMonth = wm - 1;
      }
    }

    const targetMonthDate = new Date(targetYear, targetMonth, 1);
    const curYear = targetMonthDate.getFullYear();
    const curMonth = targetMonthDate.getMonth();

    const prevMonthDate = new Date(curYear, curMonth - 1, 1);
    const prevYear = prevMonthDate.getFullYear();
    const prevMonth = prevMonthDate.getMonth();

    let highlightedMonthIncome = 0;
    let previousMonthIncome = 0;
    let highlightedWeekIncome = 0;
    let previousWeekIncome = 0;

    const currentWeekSet =
      period === 'weekly' ? new Set(getChartWeekDates(periodOffset)) : null;
    const previousWeekSet =
      period === 'weekly' ? new Set(getChartWeekDates(periodOffset - 1)) : null;

    for (const item of entries) {
      if (item.type !== 'income') continue;

      const [y, m] = item.date.split('-').map(Number);
      if (y === curYear && m - 1 === curMonth) {
        highlightedMonthIncome += item.amount;
      } else if (y === prevYear && m - 1 === prevMonth) {
        previousMonthIncome += item.amount;
      }

      if (currentWeekSet && currentWeekSet.has(item.date)) {
        highlightedWeekIncome += item.amount;
      } else if (previousWeekSet && previousWeekSet.has(item.date)) {
        previousWeekIncome += item.amount;
      }
    }

    const deltaLabel =
      period === 'weekly'
        ? formatPercentDelta(
            highlightedWeekIncome,
            previousWeekIncome,
            'Minggu Lalu'
          )
        : formatPercentDelta(
            highlightedMonthIncome,
            previousMonthIncome,
            'Bulan Lalu'
          );

    return {
      totalIncome: highlightedMonthIncome,
      deltaLabel,
    };
  }, [entries, period, periodOffset]);

  return (
    <div>
      <div className="sticky top-14 z-20 -mx-4 px-4 sm:-mx-8 sm:px-8 pt-4 sm:pt-6 pb-[38px] space-y-3 sm:space-y-4 pointer-events-none">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 bottom-0 left-[calc(50%-50vw)] w-screen -z-10 backdrop-blur-[var(--spil-blur,8px)] bg-[var(--spil-glass-bar-bg)] [mask-image:linear-gradient(to_bottom,black_calc(100%-20px),transparent_100%)]"
        />

        <section className="pointer-events-auto relative z-20 glass-surface rounded-2xl p-4 sm:p-6 space-y-3 sm:space-y-4">
        {/* Unified Header: Total Pendapatan + Centered Period Controls & Picker */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="inline-flex flex-col max-w-full">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                Total Pendapatan
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                <IoArrowDownCircleOutline className="w-3.5 h-3.5 text-[var(--spil-accent-text)] shrink-0" />
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={`${period}-${periodOffset}-${stats.deltaLabel}`}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {stats.deltaLabel}
                  </motion.span>
                </AnimatePresence>
              </span>
            </div>

            <div className="mt-2 font-display text-3xl sm:text-4xl font-bold font-mono-tabular text-slate-900 dark:text-white whitespace-nowrap">
              <AnimatedRupiah value={stats.totalIncome} />
            </div>
          </div>

          {/* Right Stack: < Mingguan Bulanan > with centered interactive Period Picker beneath */}
          <div className="inline-flex flex-col items-center gap-1">
            <div className="flex items-center gap-1.5 bg-transparent">
              <button
                type="button"
                onClick={() => handleSelectOffset(periodOffset - 1)}
                aria-label={
                  period === 'weekly' ? 'Minggu sebelumnya' : 'Bulan sebelumnya'
                }
                className="p-1.5 bg-transparent text-slate-600 dark:text-slate-300 hover:text-[var(--spil-accent-text)] transition-colors cursor-pointer shrink-0"
              >
                <IoChevronBackOutline className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleChangePeriod('weekly')}
                className={`relative px-2 py-1.5 text-xs bg-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  period === 'weekly'
                    ? 'text-[var(--spil-accent-text)] font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                }`}
              >
                <span>Mingguan</span>
                {period === 'weekly' && (
                  <motion.span
                    layoutId="overview-period-underline"
                    transition={{
                      type: 'spring',
                      stiffness: 420,
                      damping: 32,
                    }}
                    className="absolute left-1 right-1 bottom-0 h-0.5 rounded-full bg-[var(--spil-accent)]"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleChangePeriod('monthly')}
                className={`relative px-2 py-1.5 text-xs bg-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  period === 'monthly'
                    ? 'text-[var(--spil-accent-text)] font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                }`}
              >
                <span>Bulanan</span>
                {period === 'monthly' && (
                  <motion.span
                    layoutId="overview-period-underline"
                    transition={{
                      type: 'spring',
                      stiffness: 420,
                      damping: 32,
                    }}
                    className="absolute left-1 right-1 bottom-0 h-0.5 rounded-full bg-[var(--spil-accent)]"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSelectOffset(Math.min(0, periodOffset + 1))}
                disabled={periodOffset >= 0}
                aria-label={
                  period === 'weekly' ? 'Minggu berikutnya' : 'Bulan berikutnya'
                }
                className="p-1.5 bg-transparent text-slate-600 dark:text-slate-300 hover:text-[var(--spil-accent-text)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
              >
                <IoChevronForwardOutline className="w-4 h-4" />
              </button>
            </div>

            <GlassPeriodPicker
              period={period}
              periodOffset={periodOffset}
              label={periodRangeLabel}
              onSelectOffset={handleSelectOffset}
            />
          </div>
        </div>

          {/* Line Chart (Income only) */}
          <CashflowChart
            entries={entries}
            period={period}
            periodOffset={periodOffset}
            transitionDir={transitionDir}
          />
        </section>

        <h2 className="pointer-events-auto relative z-10 px-1 py-1 font-display text-base font-bold text-slate-900 dark:text-white">
          Reservasi Terdekat
        </h2>
      </div>

      <UpcomingReservations bookings={bookings} />
    </div>
  );
};
