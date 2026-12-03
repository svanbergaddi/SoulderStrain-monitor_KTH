import {
  Calc_AccelElevationDeg,
  Calc_AngleBetweenDeg,
  Calc_Calibration,
  Calc_ComplementaryGravity,
  Calc_Ewma,
  Calc_GyroPredictGravity,
  Calc_NextAngles,
  Calc_StepS,
  type AngleState,
} from '@/Measure/AngleHelpers';
import type { ImuSample, Vector3 } from '@/Shared/Types';

const still: Vector3 = { x: 0, y: 0, z: 0 };
const up: Vector3 = { x: 0, y: 1, z: 0 }; // portrait, arm down
const sideways: Vector3 = { x: 1, y: 0, z: 0 }; // landscape, arm down

const sample = (timestampMs: number, accelerationG: Vector3, rotationRadPerS: Vector3 = still): ImuSample => ({
  timestampMs,
  accelerationG,
  rotationRadPerS,
});

describe('Calc_AngleBetweenDeg', () => {
  it('same direction gives 0°, perpendicular 90°, opposite 180°', () => {
    expect(Calc_AngleBetweenDeg(up, up)).toBeCloseTo(0);
    expect(Calc_AngleBetweenDeg(up, sideways)).toBeCloseTo(90);
    expect(Calc_AngleBetweenDeg(up, { x: 0, y: -1, z: 0 })).toBeCloseTo(180);
  });

  it('ignores length (raw g values need no normalising)', () => {
    expect(Calc_AngleBetweenDeg({ x: 0, y: 1.05, z: 0 }, { x: 0, y: 0, z: 0.97 })).toBeCloseTo(90);
  });

  it('zero vector gives a number, not NaN', () => {
    expect(Number.isNaN(Calc_AngleBetweenDeg(still, up))).toBe(false);
  });
});

describe('Calc_AccelElevationDeg', () => {
  it('arm down (gravity = rest gravity) gives 0°, whatever the strapping', () => {
    expect(Calc_AccelElevationDeg(up, up)).toBeCloseTo(0);
    expect(Calc_AccelElevationDeg(sideways, sideways)).toBeCloseTo(0);
  });

  it('arm horizontal gives 90°, whatever the strapping', () => {
    expect(Calc_AccelElevationDeg({ x: 0, y: 0, z: -1 }, up)).toBeCloseTo(90);
    expect(Calc_AccelElevationDeg({ x: 0, y: 0, z: -1 }, sideways)).toBeCloseTo(90);
  });

  it('45° raise gives 45°', () => {
    expect(Calc_AccelElevationDeg({ x: 0, y: Math.SQRT1_2, z: -Math.SQRT1_2 }, up)).toBeCloseTo(45);
  });
});

describe('Calc_Calibration', () => {
  const restSamples = (accelerationG: Vector3, rotationRadPerS: Vector3 = still) =>
    Array.from({ length: 30 }, (_, i) => sample(i * 20, accelerationG, rotationRadPerS));

  it('still arm: rest gravity is the (unit) average direction', () => {
    const result = Calc_Calibration(restSamples({ x: 0, y: 0.98, z: 0 }));
    expect(result.kind).toBe('ok');
    if (result.kind === 'ok') expect(result.restGravity.y).toBeCloseTo(1);
  });

  it('rotating arm is rejected', () => {
    expect(Calc_Calibration(restSamples(up, { x: 1, y: 0, z: 0 })).kind).toBe('moving');
  });

  it('swinging arm (far from 1 g) is rejected', () => {
    expect(Calc_Calibration(restSamples({ x: 0, y: 1.5, z: 0 })).kind).toBe('moving');
  });

  it('too few samples is rejected', () => {
    expect(Calc_Calibration([sample(0, up)]).kind).toBe('tooFewSamples');
  });
});

describe('Calc_Ewma', () => {
  it('α = 1 returns the input (no filtering)', () => {
    expect(Calc_Ewma(40, 10, 1)).toBe(40);
  });

  it('first sample passes through', () => {
    expect(Calc_Ewma(40, null, 0.15)).toBe(40);
  });

  it('converges to a constant input', () => {
    let output: number | null = 0;
    for (let i = 0; i < 200; i++) output = Calc_Ewma(90, output, 0.15);
    expect(output).toBeCloseTo(90);
  });
});

describe('Calc_GyroPredictGravity', () => {
  it('turning +90° around x moves gravity from +y to −z', () => {
    let gravity = up;
    for (let i = 0; i < 1000; i++) gravity = Calc_GyroPredictGravity(gravity, { x: Math.PI / 2, y: 0, z: 0 }, 0.001);
    expect(Calc_AngleBetweenDeg(gravity, { x: 0, y: 0, z: -1 })).toBeLessThan(1);
  });

  it('no rotation or Δt = 0 keeps gravity unchanged', () => {
    expect(Calc_GyroPredictGravity(up, still, 0.02)).toEqual(up);
    expect(Calc_GyroPredictGravity(up, { x: 5, y: 0, z: 0 }, 0)).toEqual(up);
  });
});

describe('Calc_ComplementaryGravity', () => {
  it('α = 1 follows the accelerometer', () => {
    const result = Calc_ComplementaryGravity(sideways, up, still, 0.02, 1);
    expect(Calc_AngleBetweenDeg(result, sideways)).toBeCloseTo(0);
  });

  it('α = 0 only uses the gyroscope prediction', () => {
    const result = Calc_ComplementaryGravity(sideways, up, still, 0.02, 0);
    expect(Calc_AngleBetweenDeg(result, up)).toBeCloseTo(0);
  });

  it('first sample starts at the accelerometer direction', () => {
    const result = Calc_ComplementaryGravity({ x: 0, y: 2, z: 0 }, null, still, 0.02, 0.02);
    expect(result).toEqual(up);
  });
});

describe('Calc_StepS', () => {
  it('normal step in seconds', () => {
    expect(Calc_StepS(1000, 1020)).toBeCloseTo(0.02);
  });

  it('negative or too long steps give 0', () => {
    expect(Calc_StepS(1020, 1000)).toBe(0);
    expect(Calc_StepS(0, 5000)).toBe(0);
  });
});

describe('Calc_NextAngles', () => {
  /** Simulates raising the arm 0 → 90° in `durationMs` around the sensor's x axis, at 50 Hz. */
  function simulateRaise(durationMs: number): AngleState[] {
    const stepMs = 20;
    const steps = durationMs / stepMs;
    const rateRadPerS = Math.PI / 2 / (durationMs / 1000);
    const states: AngleState[] = [];
    let state: AngleState | null = null;
    for (let i = 0; i <= steps; i++) {
      const angleRad = (Math.PI / 2) * (i / steps);
      const gravity = { x: 0, y: Math.cos(angleRad), z: -Math.sin(angleRad) };
      // A sample's rotation rate covers the step since the previous sample, so sample 0 has none.
      const rotation = i > 0 ? { x: rateRadPerS, y: 0, z: 0 } : still;
      state = Calc_NextAngles(state, sample(i * stepMs, gravity, rotation), up);
      states.push(state);
    }
    return states;
  }

  it('first sample: all angles equal the accelerometer angle', () => {
    const angles = Calc_NextAngles(null, sample(0, up), up);
    expect(angles.accelDeg).toBeCloseTo(0);
    expect(angles.ewmaDeg).toBeCloseTo(0);
    expect(angles.fusedDeg).toBeCloseTo(0);
  });

  it('fast 1 s raise: algorithm 2 keeps up with the true angle', () => {
    const states = simulateRaise(1000);
    states.forEach((state) => expect(Math.abs(state.fusedDeg - state.accelDeg)).toBeLessThan(3));
    expect(states[states.length - 1].fusedDeg).toBeCloseTo(90, 0);
  });

  it('holding the arm horizontal: both algorithms settle at 90°', () => {
    let state = simulateRaise(1000).pop() as AngleState;
    for (let i = 1; i <= 200; i++) state = Calc_NextAngles(state, sample(1000 + i * 20, { x: 0, y: 0, z: -1 }), up);
    expect(state.ewmaDeg).toBeCloseTo(90, 0);
    expect(state.fusedDeg).toBeCloseTo(90, 0);
  });
});
