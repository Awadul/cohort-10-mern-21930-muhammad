import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type TouchEvent } from 'react';
import type { DailyActivityPoint } from '../utils/noteMetrics';
import styles from '../pages/InsightsPage.module.css';

export interface ActivityChartProps {
  series: DailyActivityPoint[];
  days: 7 | 30;
  activeDays: number;
  onChangeDays?: (days: 7 | 30) => void;
}

const CHART_HEIGHT = 230;
const PADDING = { top: 24, right: 16, bottom: 30, left: 38 };

interface ChartPoint {
  x: number;
  y: number;
}

function useChartWidth(fallback = 620) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const next = el.clientWidth;
      if (next > 0) setWidth(Math.max(260, next));
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { containerRef, width };
}

function buildSmoothLine(points: ChartPoint[], top: number, bottom: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  const clampY = (value: number) => Math.min(bottom, Math.max(top, value));
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = clampY(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function formatTooltipDate(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getDeltaBadge(point: DailyActivityPoint, prev?: DailyActivityPoint): { text: string; tone: 'up' | 'flat' } {
  if (!prev) {
    return { text: point.count > 0 ? `+${point.count}` : '0', tone: point.count > 0 ? 'up' : 'flat' };
  }
  const diff = point.count - prev.count;
  if (diff === 0) return { text: '0%', tone: 'flat' };
  const usePercent = prev.count > 0;
  const value = usePercent ? Math.round((diff / prev.count) * 100) : diff;
  const sign = diff > 0 ? '+' : '';
  return { text: `${sign}${value}${usePercent ? '%' : ''}`, tone: diff > 0 ? 'up' : 'flat' };
}

export default function ActivityChart({ series, days, activeDays, onChangeDays }: ActivityChartProps) {
  const { containerRef, width } = useChartWidth();
  const [activeIndex, setActiveIndex] = useState(-1);
  const pointCount = series.length;

  useEffect(() => {
    setActiveIndex(-1);
  }, [days, pointCount]);

  const innerWidth = Math.max(120, width - PADDING.left - PADDING.right);
  const innerHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;
  const plotBottom = PADDING.top + innerHeight;

  const rawMax = Math.max(1, ...series.map((point) => point.count));
  const yMax = rawMax <= 2 ? 2 : Math.ceil(rawMax / 2) * 2;
  const yTicks = [yMax, yMax / 2, 0];

  const points = useMemo<ChartPoint[]>(
    () =>
      series.map((point, index) => {
        const ratio = pointCount <= 1 ? 0.5 : index / (pointCount - 1);
        return {
          x: PADDING.left + ratio * innerWidth,
          y: PADDING.top + innerHeight - (point.count / yMax) * innerHeight,
        };
      }),
    [series, pointCount, innerWidth, innerHeight, yMax]
  );

  const linePath = useMemo(() => buildSmoothLine(points, PADDING.top, plotBottom), [points, plotBottom]);
  const areaPath = useMemo(() => {
    if (points.length === 0) return '';
    const first = points[0];
    const last = points[points.length - 1];
    return `${linePath} L ${last.x} ${plotBottom} L ${first.x} ${plotBottom} Z`;
  }, [linePath, points, plotBottom]);

  const safeActiveIndex = activeIndex >= 0 && activeIndex < pointCount ? activeIndex : -1;
  const activePoint = safeActiveIndex >= 0 ? series[safeActiveIndex] : null;
  const activeCoord = safeActiveIndex >= 0 ? points[safeActiveIndex] : null;
  const previousPoint = safeActiveIndex > 0 ? series[safeActiveIndex - 1] : undefined;
  const delta = activePoint ? getDeltaBadge(activePoint, previousPoint) : null;

  const resolveNearestIndex = (clientX: number, rect: DOMRect) => {
    if (pointCount === 0 || rect.width === 0) return -1;
    const svgX = ((clientX - rect.left) / rect.width) * width;
    const ratio = (svgX - PADDING.left) / innerWidth;
    const idx = Math.round(ratio * (pointCount - 1));
    return Math.min(pointCount - 1, Math.max(0, idx));
  };

  const handlePointerMove = (event: MouseEvent<HTMLDivElement> | TouchEvent<HTMLDivElement>) => {
    const svg = event.currentTarget.querySelector('svg');
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const clientX = 'touches' in event ? event.touches[0]?.clientX : event.clientX;
    if (typeof clientX !== 'number') return;
    setActiveIndex(resolveNearestIndex(clientX, rect));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (pointCount === 0) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setActiveIndex((prev) => (prev < 0 ? 0 : (prev + 1) % pointCount));
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setActiveIndex((prev) => (prev < 0 ? pointCount - 1 : (prev - 1 + pointCount) % pointCount));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(pointCount - 1);
    }
  };

  const labelIndexes = useMemo(() => {
    if (pointCount === 0) return new Set<number>();
    if (days === 7) {
      return new Set(Array.from({ length: pointCount }, (_, index) => index));
    }
    const last = pointCount - 1;
    const maxLabels = Math.max(2, Math.floor(innerWidth / 68));
    const step = Math.max(1, Math.ceil(last / (maxLabels - 1)));
    const indexes = new Set<number>();
    for (let i = 0; i < last; i += step) indexes.add(i);

    const pxPerDay = innerWidth / Math.max(1, last);
    if (indexes.size > 0) {
      const lastBeforeEnd = Math.max(...indexes);
      if ((last - lastBeforeEnd) * pxPerDay < 56) indexes.delete(lastBeforeEnd);
    }
    indexes.add(last);
    return indexes;
  }, [days, pointCount, innerWidth]);

  const describePoint = (point: DailyActivityPoint) =>
    `${formatTooltipDate(point.dateKey)}: ${point.count} ${point.count === 1 ? 'note' : 'notes'} updated`;

  const tooltipWidth = 168;
  const tooltipLeft = activeCoord
    ? Math.min(Math.max(activeCoord.x - tooltipWidth / 2, 8), Math.max(8, width - tooltipWidth - 8))
    : 8;
  const tooltipTop = activeCoord ? Math.max(6, Math.min(activeCoord.y - 82, CHART_HEIGHT - 70)) : 6;

  return (
    <section className={`${styles.chartCard} ${styles.activityCard}`} aria-label="Note consistency chart">
      <div className={styles.cardHeader}>
        <div className={styles.cardTitleGroup}>
          <h2 className={styles.cardTitle}>Consistency</h2>
          <p className={styles.cardSubtitle}>
            Active {activeDays} of the last {days} days
            <span className={styles.daysBadge}>{days}d</span>
          </p>
        </div>

        {onChangeDays && (
          <div className={styles.rangePills} role="radiogroup" aria-label="Timeframe">
            <button
              type="button"
              role="radio"
              aria-checked={days === 7}
              className={`${styles.rangePill} ${days === 7 ? styles.rangePillActive : ''}`}
              onClick={() => onChangeDays(7)}
            >
              7 days
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={days === 30}
              className={`${styles.rangePill} ${days === 30 ? styles.rangePillActive : ''}`}
              onClick={() => onChangeDays(30)}
            >
              30 days
            </button>
          </div>
        )}
      </div>

      <div
        className={styles.chartWrap}
        ref={containerRef}
        tabIndex={0}
        role="group"
        aria-label={`Note activity chart over the last ${days} days. Use the left and right arrow keys to read daily values.`}
        onKeyDown={handleKeyDown}
        onFocus={() => setActiveIndex((prev) => (prev < 0 && pointCount > 0 ? pointCount - 1 : prev))}
        onBlur={() => setActiveIndex(-1)}
        onMouseMove={handlePointerMove}
        onMouseLeave={() => setActiveIndex(-1)}
        onTouchStart={handlePointerMove}
        onTouchMove={handlePointerMove}
      >
        <svg
          width={width}
          height={CHART_HEIGHT}
          viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
          className={styles.lineSvg}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="activityAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f2b9d8" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#f2b9d8" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="activityLineStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#e79fc6" />
              <stop offset="55%" stopColor="#f6c6de" />
              <stop offset="100%" stopColor="#c39bea" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y = PADDING.top + innerHeight - (tick / yMax) * innerHeight;
            return (
              <g key={tick}>
                <line
                  x1={PADDING.left}
                  x2={width - PADDING.right}
                  y1={y}
                  y2={y}
                  stroke="rgba(255, 255, 255, 0.09)"
                  strokeWidth="1"
                />
                <text x={PADDING.left - 8} y={y + 4} textAnchor="end" className={styles.axisLabel}>
                  {Math.round(tick)}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="url(#activityAreaFill)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="url(#activityLineStroke)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {points.map((point, index) => (
            <circle
              key={series[index].dateKey}
              cx={point.x}
              cy={point.y}
              r={days === 7 ? 2.4 : 1.7}
              fill="#f6c6de"
              opacity={activeIndex >= 0 && activeIndex !== index ? 0.45 : 0.8}
            />
          ))}

          {activeCoord && (
            <>
              <line
                x1={activeCoord.x}
                x2={activeCoord.x}
                y1={activeCoord.y}
                y2={plotBottom}
                stroke="rgba(255, 255, 255, 0.45)"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <circle cx={activeCoord.x} cy={activeCoord.y} r="10" fill="rgba(246, 198, 222, 0.28)" />
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r="4.6"
                fill="#fff2f9"
                stroke="#f2b9d8"
                strokeWidth="1.5"
                className={styles.activeDot}
              />
            </>
          )}

          {series.map((point, index) => {
            if (!labelIndexes.has(index)) return null;
            const coord = points[index];
            if (!coord) return null;
            const isFirst = index === 0;
            const isLast = index === pointCount - 1;
            const anchor = isFirst && !isLast ? 'start' : isLast && !isFirst ? 'end' : 'middle';
            const labelX =
              anchor === 'start'
                ? PADDING.left
                : anchor === 'end'
                  ? width - PADDING.right
                  : coord.x;
            return (
              <text
                key={`label-${point.dateKey}`}
                x={labelX}
                y={CHART_HEIGHT - 8}
                textAnchor={anchor}
                className={styles.axisLabel}
              >
                {point.label}
              </text>
            );
          })}
        </svg>

        {activePoint && delta && (
          <div
            className={styles.tooltip}
            style={{ left: tooltipLeft, top: tooltipTop, width: tooltipWidth }}
            aria-hidden="true"
          >
            <div className={styles.tooltipDate}>{formatTooltipDate(activePoint.dateKey)}</div>
            <div className={styles.tooltipRow}>
              <span className={styles.tooltipValue}>
                {activePoint.count} {activePoint.count === 1 ? 'note' : 'notes'}
              </span>
              <span className={`${styles.tooltipBadge} ${delta.tone === 'up' ? styles.tooltipBadgeUp : ''}`}>
                {delta.text}
              </span>
            </div>
          </div>
        )}

        <span className={styles.srOnly} aria-live="polite">
          {activePoint ? describePoint(activePoint) : ''}
        </span>
      </div>
    </section>
  );
}
