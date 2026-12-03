import type { ImuSample, Vector3 } from '@/Shared/Types';

// Pure logic: turns IMU samples into elevation angles. No sensors, no state, so it is unit tested
// and works the same for the phone and the Movesense.
//
// Calibration: before measuring, the arm hangs still at the side and we store which way gravity
// points in the sensor ("rest gravity"). Elevation = angle between the current gravity direction and
// that rest direction. So the sensor can be strapped in any orientation, on either arm, and the angle
// covers raising the arm in any direction (sideways or forwards).

export type AngleConfig = {
  /** Algorithm 1: EWMA weight of the newest value (1 = no filtering). */
  ewmaAlpha: number;
  /** Algorithm 2: weight of the accelerometer; (1 − α) goes to the gyroscope prediction. */
  complementaryAlpha: number;
};

// At 50 Hz: EWMA time constant ≈ 0.02 s / 0.25 = 0.08 s; complementary ≈ 0.02 s / 0.02 = 1 s.
// Tuned on a real recording (recordings/…11-31-57): EWMA 0.15 lagged 80 ms and peaked at 86° on a fast
// raise; 0.25 lags 20 ms, peaks at 90° and is still 4.5× smoother than the raw angle at rest.
// The complementary α barely mattered between 0.005 and 0.05, so it stays at 0.02.
export const DEFAULT_ANGLE_CONFIG: AngleConfig = { ewmaAlpha: 0.25, complementaryAlpha: 0.02 };

/** Gaps longer than this (sensor paused) are not integrated, so one gap can't throw the angle off. */
export const MAX_GYRO_STEP_S = 0.5;

/** Calibration fails if the arm moves faster than this (rad/s ≈ 15°/s)... */
export const CALIBRATION_MAX_ROTATION_RAD_PER_S = 0.25;
/** ...or the acceleration differs from 1 g by more than this (the arm is being swung). */
export const CALIBRATION_MAX_G_ERROR = 0.1;
export const CALIBRATION_MIN_SAMPLES = 20;

export type AngleState = {
  timestampMs: number;
  /** Elevation from the accelerometer alone, unfiltered. */
  accelDeg: number;
  /** Algorithm 1: accelerometer angle after the EWMA filter. */
  ewmaDeg: number;
  /** Algorithm 2: complementary filter of accelerometer + gyroscope. */
  fusedDeg: number;
  /** Algorithm 2's estimate of the gravity direction (unit vector), carried to the next sample. */
  fusedGravity: Vector3;
};

export type CalibrationResult =
  | { kind: 'ok'; restGravity: Vector3 }
  | { kind: 'moving' }
  | { kind: 'tooFewSamples' };

// ── Vector maths ────────────────────────────────────────────────────────────

export function Calc_RadToDeg(radians: number): number {
  return (radians * 180) / Math.PI;
}

export function Calc_Length(v: Vector3): number {
  return Math.hypot(v.x, v.y, v.z);
}

/** Unit vector in the same direction; the zero vector stays zero (no NaN). */
export function Calc_Normalize(v: Vector3): Vector3 {
  const length = Calc_Length(v);
  if (length === 0) return { x: 0, y: 0, z: 0 };
  return { x: v.x / length, y: v.y / length, z: v.z / length };
}

export function Calc_Dot(a: Vector3, b: Vector3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function Calc_Cross(a: Vector3, b: Vector3): Vector3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

/** Angle between two vectors, 0–180°. atan2 instead of acos: accurate near 0° and needs no normalising. */
export function Calc_AngleBetweenDeg(a: Vector3, b: Vector3): number {
  return Calc_RadToDeg(Math.atan2(Calc_Length(Calc_Cross(a, b)), Calc_Dot(a, b)));
}

// ── Calibration ─────────────────────────────────────────────────────────────

/** Rest gravity = average acceleration while the arm hangs still. Rejects it if the arm moved. */
export function Calc_Calibration(samples: ImuSample[]): CalibrationResult {
  if (samples.length < CALIBRATION_MIN_SAMPLES) return { kind: 'tooFewSamples' };

  const isMoving = samples.some(
    (sample) =>
      Calc_Length(sample.rotationRadPerS) > CALIBRATION_MAX_ROTATION_RAD_PER_S ||
      Math.abs(Calc_Length(sample.accelerationG) - 1) > CALIBRATION_MAX_G_ERROR,
  );
  if (isMoving) return { kind: 'moving' };

  const sum = samples.reduce(
    (total, sample) => ({
      x: total.x + sample.accelerationG.x,
      y: total.y + sample.accelerationG.y,
      z: total.z + sample.accelerationG.z,
    }),
    { x: 0, y: 0, z: 0 },
  );
  return { kind: 'ok', restGravity: Calc_Normalize(sum) };
}

// ── The two algorithms ──────────────────────────────────────────────────────

/** Elevation from the accelerometer: angle between gravity now and gravity at rest. */
export function Calc_AccelElevationDeg(accelerationG: Vector3, restGravity: Vector3): number {
  return Calc_AngleBetweenDeg(accelerationG, restGravity);
}

/** Algorithm 1: y(n) = α·x(n) + (1 − α)·y(n−1). The first value has no history, so it passes through. */
export function Calc_Ewma(input: number, previousOutput: number | null, alpha: number): number {
  if (previousOutput === null) return input;
  return alpha * input + (1 - alpha) * previousOutput;
}

/**
 * Gyroscope step: when the sensor turns with angular velocity ω, a fixed direction (gravity) seen from
 * the sensor turns the opposite way: dg/dt = g × ω. One small step of Δt, then back to unit length.
 */
export function Calc_GyroPredictGravity(gravity: Vector3, rotationRadPerS: Vector3, stepS: number): Vector3 {
  const change = Calc_Cross(gravity, rotationRadPerS);
  return Calc_Normalize({
    x: gravity.x + change.x * stepS,
    y: gravity.y + change.y * stepS,
    z: gravity.z + change.z * stepS,
  });
}

/**
 * Algorithm 2: y(n) = α·x1(n) + (1 − α)·x2(n), applied to the gravity direction instead of the angle,
 * so it works for any strapping:
 *   x1 = gravity direction from the accelerometer (noisy, but no drift),
 *   x2 = previous estimate turned by the gyroscope (smooth, but drifts over time).
 */
export function Calc_ComplementaryGravity(
  accelerationG: Vector3,
  previousGravity: Vector3 | null,
  rotationRadPerS: Vector3,
  stepS: number,
  alpha: number,
): Vector3 {
  const accelGravity = Calc_Normalize(accelerationG);
  if (previousGravity === null) return accelGravity;
  const gyroGravity = Calc_GyroPredictGravity(previousGravity, rotationRadPerS, stepS);
  return Calc_Normalize({
    x: alpha * accelGravity.x + (1 - alpha) * gyroGravity.x,
    y: alpha * accelGravity.y + (1 - alpha) * gyroGravity.y,
    z: alpha * accelGravity.z + (1 - alpha) * gyroGravity.z,
  });
}

/** Time between two samples in seconds; 0 if it is negative or too long to trust. */
export function Calc_StepS(previousTimestampMs: number, timestampMs: number): number {
  const stepS = (timestampMs - previousTimestampMs) / 1000;
  return stepS > 0 && stepS <= MAX_GYRO_STEP_S ? stepS : 0;
}

/** One processing step: previous angles + new sample → new angles. Used for every sample, from any sensor. */
export function Calc_NextAngles(
  previous: AngleState | null,
  sample: ImuSample,
  restGravity: Vector3,
  config: AngleConfig = DEFAULT_ANGLE_CONFIG,
): AngleState {
  const accelDeg = Calc_AccelElevationDeg(sample.accelerationG, restGravity);
  const stepS = previous ? Calc_StepS(previous.timestampMs, sample.timestampMs) : 0;
  const fusedGravity = Calc_ComplementaryGravity(
    sample.accelerationG,
    previous?.fusedGravity ?? null,
    sample.rotationRadPerS,
    stepS,
    config.complementaryAlpha,
  );

  return {
    timestampMs: sample.timestampMs,
    accelDeg,
    ewmaDeg: Calc_Ewma(accelDeg, previous?.ewmaDeg ?? null, config.ewmaAlpha),
    fusedDeg: Calc_AngleBetweenDeg(fusedGravity, restGravity),
    fusedGravity,
  };
}
