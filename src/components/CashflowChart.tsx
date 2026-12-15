import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SpilEntry } from '../types/spil';
import {
  formatCompactRupiah,
  formatRupiah,
  formatTanggal,
  formatTanggalPendek,
  getChartWeekDates,
} from '../utils/format';

export type PeriodMode = 'weekly' | 'monthly';

const WEEKDAY_LABELS = [
  'Sen',
  'Sel',
  'Rab',
  'Kam',
  'Jum',
  'Sab',
  'Min',
] as const;

interface CashflowChartProps {
  entries: SpilEntry[];
  period: PeriodMode;
  periodOffset: number; // 0 = current, -1 = previous, etc.
  transitionDir?: number; // -1 = previous, 1 = next, 0 = mode change
}

interface Point {
  x: number;
  y: number;
}

function buildSmoothPath(points: Point[], baselineY: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.min(baselineY, p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.min(baselineY, p2.y - (p3.y - p1.y) / 6);

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

const CHART_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.7,
};

const SLIDE_VARIANTS = {
  enter: (dir: number) => ({
    x: dir === 0 ? 0 : dir > 0 ? 36 : -36,
    scale: 0.982,
    opacity: 0,
  }),
  center: {
    x: 0,
    scale: 1,
    opacity: 1,
    transition: {
      x: { type: 'spring' as const, stiffness: 340, damping: 32, mass: 0.85 },
      scale: { duration: 0.26, ease: [0.22, 1, 0.36, 1] as const },
      opacity: { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const },
    },
  },
  exit: (dir: number) => ({
    x: dir === 0 ? 0 : dir > 0 ? -36 : 36,
    scale: 0.982,
    opacity: 0,
    transition: {
      x: { duration: 0.22, ease: [0.32, 0.72, 0, 1] as const },
      scale: { duration: 0.2, ease: 'easeOut' as const },
      opacity: { duration: 0.18, ease: 'easeOut' as const },
    },
  }),
};

interface ChartSvgPanelProps {
  entries: SpilEntry[];
  period: PeriodMode;
  periodOffset: number;
  onHoverPointChange: (point: { date: string; income: number } | null) => void;
}

const ChartSvgPanel: React.FC<ChartSvgPanelProps> = ({
  entries,
  period,
  periodOffset,
  onHoverPointChange,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const gradientId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);

  const series = useMemo(() => {
    const days: {
      date: string;
      label: string;
      income: number;
    }[] = [];

    const map = new Map<string, number>();
    for (const entry of entries) {
      if (entry.type !== 'income') continue;
      map.set(entry.date, (map.get(entry.date) ?? 0) + entry.amount);
    }

    if (period === 'weekly') {
      const weekDates = getChartWeekDates(periodOffset);
      weekDates.forEach((iso, idx) => {
        days.push({
          date: iso,
          label: `${WEEKDAY_LABELS[idx]}, ${formatTanggalPendek(iso)}`,
          income: map.get(iso) ?? 0,
        });
      });
    } else {
      const now = new Date();
      const target = new Date(
        now.getFullYear(),
        now.getMonth() + periodOffset,
        1
      );
      const year = target.getFullYear();
      const month = target.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        days.push({
          date: iso,
          label: String(d).padStart(2, '0'),
          income: map.get(iso) ?? 0,
        });
      }
    }

    return days;
  }, [entries, period, periodOffset]);

  useEffect(() => {
    if (hoveredIndex !== null && series[hoveredIndex]) {
      onHoverPointChange({
        date: series[hoveredIndex].date,
        income: series[hoveredIndex].income,
      });
    } else {
      onHoverPointChange(null);
    }
  }, [hoveredIndex, series, onHoverPointChange]);

  const maxVal = useMemo(() => {
    let max = 0;
    for (const d of series) {
      if (d.income > max) max = d.income;
    }
    return max > 0 ? max * 1.12 : 1_000_000;
  }, [series]);

  const chartHeight = 250;
  const chartWidth = 820;
  const padLeft = 14;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 30;
  const innerWidth = chartWidth - padLeft - padRight;
  const innerHeight = chartHeight - padTop - padBottom;
  const baselineY = padTop + innerHeight;

  const incomePoints: Point[] = series.map((d, idx) => {
    const x =
      series.length > 1
        ? padLeft + (idx / (series.length - 1)) * innerWidth
        : padLeft + innerWidth / 2;
    const y = baselineY - (d.income / maxVal) * innerHeight;
    return { x, y };
  });

  const incomeLinePath = buildSmoothPath(incomePoints, baselineY);
  const incomeAreaPath =
    incomePoints.length > 0
      ? `${incomeLinePath} L ${incomePoints[incomePoints.length - 1].x.toFixed(2)} ${baselineY} L ${incomePoints[0].x.toFixed(2)} ${baselineY} Z`
      : '';

  const activeIncomeCoord =
    hoveredIndex !== null && incomePoints[hoveredIndex]
      ? incomePoints[hoveredIndex]
      : null;

  const hitSlotWidth = innerWidth / Math.max(1, series.length);

  const updateIndexFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || series.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;

    const svgX = ((clientX - rect.left) / rect.width) * chartWidth;
    const clampedX = Math.max(padLeft, Math.min(chartWidth - padRight, svgX));
    const ratio = (clampedX - padLeft) / Math.max(1, innerWidth);
    const idx = Math.round(ratio * (series.length - 1));
    setHoveredIndex(Math.max(0, Math.min(series.length - 1, idx)));
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${chartWidth} ${chartHeight}`}
      className="w-full h-44 sm:h-56 lg:h-60 select-none touch-pan-y"
      role="img"
      aria-label="Grafik garis pendapatan lapangan"
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' || e.buttons > 0) {
          updateIndexFromClientX(e.clientX);
        }
      }}
      onPointerLeave={() => setHoveredIndex(null)}
      onTouchMove={(e) => {
        if (e.touches[0]) {
          updateIndexFromClientX(e.touches[0].clientX);
        }
      }}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--spil-accent)" stopOpacity="0.26" />
          <stop offset="100%" stopColor="var(--spil-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Horizontal Grid Lines */}
      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const y = padTop + innerHeight * (1 - ratio);
        return (
          <g key={ratio}>
            <line
              x1={padLeft}
              y1={y}
              x2={chartWidth - padRight}
              y2={y}
              className="stroke-slate-900/10 dark:stroke-white/10"
              strokeDasharray={ratio === 0 ? undefined : '3 4'}
              strokeWidth={1}
            />
            {ratio > 0 && ratio < 1 && (
              <text
                x={padLeft}
                y={y - 5}
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono-tabular"
              >
                {formatCompactRupiah(maxVal * ratio)}
              </text>
            )}
          </g>
        );
      })}

      {/* Area fill under Income Line */}
      {incomeAreaPath && (
        <path d={incomeAreaPath} fill={`url(#${gradientId})`} />
      )}

      {/* Income Line */}
      {incomeLinePath && (
        <path
          d={incomeLinePath}
          fill="none"
          stroke="var(--spil-accent)"
          strokeWidth={2.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Weekly Data Points */}
      {period === 'weekly' &&
        series.map((d, idx) => (
          <motion.circle
            key={`dot-${d.date}`}
            cx={incomePoints[idx].x}
            cy={incomePoints[idx].y}
            animate={{
              r: hoveredIndex === idx ? 5.5 : 3.5,
              opacity: hoveredIndex === idx ? 0 : 1,
            }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            fill="var(--spil-accent)"
          />
        ))}

      {/* Smooth Spring-Animated Crosshair, Halo & Highlight Dot */}
      <AnimatePresence>
        {activeIncomeCoord && (
          <motion.g
            key="active-crosshair"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none"
          >
            <motion.line
              initial={false}
              animate={{
                x1: activeIncomeCoord.x,
                x2: activeIncomeCoord.x,
              }}
              transition={CHART_SPRING}
              y1={padTop}
              y2={baselineY}
              stroke="var(--spil-accent)"
              strokeOpacity={0.45}
              strokeWidth={1.25}
              strokeDasharray="3 3"
            />
            <motion.circle
              initial={false}
              animate={{
                cx: activeIncomeCoord.x,
                cy: activeIncomeCoord.y,
              }}
              transition={CHART_SPRING}
              r={11}
              fill="var(--spil-accent)"
              fillOpacity={0.2}
            />
            <motion.circle
              initial={false}
              animate={{
                cx: activeIncomeCoord.x,
                cy: activeIncomeCoord.y,
              }}
              transition={CHART_SPRING}
              r={5.5}
              fill="var(--spil-accent)"
              className="stroke-white dark:stroke-slate-900"
              strokeWidth={2}
            />
          </motion.g>
        )}
      </AnimatePresence>

      {/* X-axis Labels & Full-Height Interactive Hit Columns (Chart + Dates) */}
      {series.map((d, idx) => {
        const x = incomePoints[idx].x;
        const isHovered = hoveredIndex === idx;
        const dayNum = idx + 1;
        const showLabel =
          period === 'weekly' ||
          idx === 0 ||
          idx === series.length - 1 ||
          (dayNum % 5 === 0 && dayNum < series.length - 1);

        const anchor =
          idx === 0
            ? 'start'
            : idx === series.length - 1
              ? 'end'
              : 'middle';

        return (
          <g key={d.date}>
            {showLabel && (
              <text
                x={x}
                y={chartHeight - 8}
                textAnchor={anchor}
                className={`text-[10px] font-mono-tabular transition-colors duration-200 pointer-events-none ${
                  isHovered
                    ? 'fill-[var(--spil-accent-text)] font-semibold'
                    : 'fill-slate-500 dark:fill-slate-400'
                }`}
              >
                {d.label}
              </text>
            )}

            <rect
              x={x - hitSlotWidth / 2}
              y={padTop}
              width={hitSlotWidth}
              height={chartHeight - padTop}
              fill="transparent"
              tabIndex={0}
              aria-label={`${formatTanggal(d.date)}: ${formatRupiah(d.income)}`}
              className="cursor-pointer focus:outline-none"
              onMouseEnter={() => setHoveredIndex(idx)}
              onFocus={() => setHoveredIndex(idx)}
              onBlur={() =>
                setHoveredIndex((prev) => (prev === idx ? null : prev))
              }
              onTouchStart={() => setHoveredIndex(idx)}
            />
          </g>
        );
      })}
    </svg>
  );
};

export const CashflowChart: React.FC<CashflowChartProps> = ({
  entries,
  period,
  periodOffset,
  transitionDir = 0,
}) => {
  const [activePoint, setActivePoint] = useState<{
    date: string;
    income: number;
  } | null>(null);

  useEffect(() => {
    setActivePoint(null);
  }, [period, periodOffset]);

  return (
    <div className="space-y-2">
      {/* Smooth Hover / Focus Readout */}
      <div className="min-h-[20px] flex items-center justify-end font-mono-tabular text-xs overflow-hidden">
        <AnimatePresence>
          {activePoint && (
            <motion.div
              key="hover-readout"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center justify-end gap-3"
            >
              <span className="font-sans font-medium text-slate-700 dark:text-slate-300 transition-opacity duration-150">
                {formatTanggal(activePoint.date)}
              </span>
              <span className="font-semibold text-[var(--spil-accent-text)] transition-opacity duration-150">
                {formatRupiah(activePoint.income)}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Smooth Directional Chart Transition Between Months / Weeks */}
      <div className="relative w-full overflow-hidden">
        <AnimatePresence
          mode="popLayout"
          initial={false}
          custom={transitionDir}
        >
          <motion.div
            key={`${period}-${periodOffset}`}
            custom={transitionDir}
            variants={SLIDE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            className="w-full"
          >
            <ChartSvgPanel
              entries={entries}
              period={period}
              periodOffset={periodOffset}
              onHoverPointChange={setActivePoint}
            />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
