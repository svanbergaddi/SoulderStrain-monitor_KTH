import { Calc_ChartPoints, Calc_ChartRange, Format_SvgPath, type ChartPoint } from '@/Shared/ChartHelpers';
import type { RecordingRow } from '@/Shared/Types';

/** `count` rows at 50 Hz with the angle rising 1° per row. */
const rows = (count: number): RecordingRow[] =>
  Array.from({ length: count }, (_, i) => ({
    timeMs: i * 20,
    accelDeg: i,
    ewmaDeg: i,
    fusedDeg: i + 1,
    sample: { timestampMs: i * 20, accelerationG: { x: 0, y: 1, z: 0 }, rotationRadPerS: { x: 0, y: 0, z: 0 } },
  }));

describe('Calc_ChartPoints', () => {
  it('empty recording gives no points', () => {
    expect(Calc_ChartPoints([], 0)).toEqual([]);
  });

  it('few rows: all of them, converted to seconds', () => {
    const points = Calc_ChartPoints(rows(3), 0);
    expect(points.map((p) => p.timeS)).toEqual([0, 0.02, 0.04]);
    expect(points[2]).toEqual({ timeS: 0.04, ewmaDeg: 2, fusedDeg: 3 });
  });

  it('many rows: thinned to at most maxPoints + the last row', () => {
    const points = Calc_ChartPoints(rows(1000), 0, 100);
    expect(points.length).toBeLessThanOrEqual(101);
    expect(points[points.length - 1].timeS).toBeCloseTo(999 * 0.02);
  });

  it('only rows at or after fromTimeMs (the live window)', () => {
    const points = Calc_ChartPoints(rows(1000), 19000);
    expect(points[0].timeS).toBeGreaterThanOrEqual(19);
  });
});

describe('Calc_ChartRange', () => {
  const point = (timeS: number, deg: number): ChartPoint => ({ timeS, ewmaDeg: deg, fusedDeg: deg });

  it('live, shorter than the window: 0 to window', () => {
    expect(Calc_ChartRange([point(3, 40)], 10)).toEqual({ fromS: 0, toS: 10, maxDeg: 90 });
  });

  it('live, longer than the window: scrolls with the newest point', () => {
    expect(Calc_ChartRange([point(14, 40), point(25, 40)], 10)).toEqual({ fromS: 15, toS: 25, maxDeg: 90 });
  });

  it('finished: the whole recording', () => {
    expect(Calc_ChartRange([point(0, 0), point(31, 40)], null)).toEqual({ fromS: 0, toS: 31, maxDeg: 90 });
  });

  it('y axis grows in 30° steps above 90°', () => {
    expect(Calc_ChartRange([point(1, 95)], 10).maxDeg).toBe(120);
  });
});

describe('Format_SvgPath', () => {
  const range = { fromS: 0, toS: 10, maxDeg: 90 };

  it('0° at the start is bottom-left, 90° at the end is top-right', () => {
    const points = [
      { timeS: 0, ewmaDeg: 0, fusedDeg: 0 },
      { timeS: 10, ewmaDeg: 90, fusedDeg: 90 },
    ];
    expect(Format_SvgPath(points, (p) => p.ewmaDeg, range, 200, 100)).toBe('M0.0 100.0 L200.0 0.0');
  });

  it('values outside the axis are clamped to its edge', () => {
    const points = [{ timeS: 5, ewmaDeg: 150, fusedDeg: -10 }];
    expect(Format_SvgPath(points, (p) => p.ewmaDeg, range, 200, 100)).toBe('M100.0 0.0');
    expect(Format_SvgPath(points, (p) => p.fusedDeg, range, 200, 100)).toBe('M100.0 100.0');
  });

  it('no points gives an empty path', () => {
    expect(Format_SvgPath([], (p) => p.ewmaDeg, range, 200, 100)).toBe('');
  });
});
