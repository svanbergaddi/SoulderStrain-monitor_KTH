import type { RecordingRow } from '@/Shared/Types';

// Pure logic for the angle chart: which points to draw, the axis ranges and the SVG line path.
// Kept apart from the chart component so it can be unit tested without rendering anything.

export type ChartPoint = { timeS: number; ewmaDeg: number; fusedDeg: number };

export type ChartRange = { fromS: number; toS: number; maxDeg: number };

/** Seconds of history shown while recording; the chart scrolls after that. */
export const LIVE_WINDOW_S = 10;
/** A phone screen is ~350 pt wide: more points than this can't be seen, only cost time to draw. */
export const MAX_CHART_POINTS = 300;
/** The y axis always shows at least 0–90°, the range the lab measures. */
export const MIN_MAX_DEG = 90;

/**
 * Picks at most `maxPoints` rows at or after `fromTimeMs`, evenly spread (every n-th row).
 * The last row is always kept, so the line ends at the newest value.
 */
export function Calc_ChartPoints(rows: RecordingRow[], fromTimeMs: number, maxPoints: number = MAX_CHART_POINTS): ChartPoint[] {
  let firstIndex = rows.length;
  // Rows are in time order: search from the end, since the live window is the newest part.
  while (firstIndex > 0 && rows[firstIndex - 1].timeMs >= fromTimeMs) firstIndex -= 1;
  const count = rows.length - firstIndex;
  if (count === 0) return [];

  const stride = Math.max(1, Math.ceil(count / maxPoints));
  const points: ChartPoint[] = [];
  for (let i = firstIndex; i < rows.length; i += stride) points.push(Calc_ToChartPoint(rows[i]));
  const lastRow = rows[rows.length - 1];
  if (points[points.length - 1].timeS !== lastRow.timeMs / 1000) points.push(Calc_ToChartPoint(lastRow));
  return points;
}

function Calc_ToChartPoint(row: RecordingRow): ChartPoint {
  return { timeS: row.timeMs / 1000, ewmaDeg: row.ewmaDeg, fusedDeg: row.fusedDeg };
}

/**
 * Axis ranges. Live: a fixed-width window that scrolls once the recording is longer than it.
 * Finished (windowS = null): the whole recording. Y: 0 to the highest angle, rounded up to 30°, at least 90°.
 */
export function Calc_ChartRange(points: ChartPoint[], windowS: number | null): ChartRange {
  const lastS = points.length > 0 ? points[points.length - 1].timeS : 0;
  let highestDeg = 0;
  for (const point of points) highestDeg = Math.max(highestDeg, point.ewmaDeg, point.fusedDeg);
  const maxDeg = Math.max(MIN_MAX_DEG, Math.ceil(highestDeg / 30) * 30);

  if (windowS === null) return { fromS: 0, toS: Math.max(lastS, 1), maxDeg };
  const toS = Math.max(lastS, windowS);
  return { fromS: toS - windowS, toS, maxDeg };
}

/** SVG path "M x y L x y …" for one line, scaled into a width × height box (y grows downwards in SVG). */
export function Format_SvgPath(
  points: ChartPoint[],
  pickDeg: (point: ChartPoint) => number,
  range: ChartRange,
  width: number,
  height: number,
): string {
  const spanS = range.toS - range.fromS || 1;
  return points
    .map((point, index) => {
      const x = ((point.timeS - range.fromS) / spanS) * width;
      const y = height - (Math.min(Math.max(pickDeg(point), 0), range.maxDeg) / range.maxDeg) * height;
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}
