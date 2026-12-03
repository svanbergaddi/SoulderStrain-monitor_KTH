// Our own data model. Sensor services convert their raw data into these types,
// so the algorithms and screens never depend on a specific sensor (phone or Movesense).

export type Vector3 = { x: number; y: number; z: number };

/** One combined reading from an IMU (accelerometer + gyroscope). */
export type ImuSample = {
  timestampMs: number;
  /** Acceleration including gravity, in g (1 g = 9.81 m/s²). Sensor held still and upright → y = +1. */
  accelerationG: Vector3;
  /** Angular velocity in rad/s. */
  rotationRadPerS: Vector3;
};

export type SensorSource = 'phone' | 'movesense';

/** One recorded moment: both algorithms' angles plus the raw sample they came from. */
export type RecordingRow = {
  /** Time since the recording started. */
  timeMs: number;
  accelDeg: number;
  ewmaDeg: number;
  fusedDeg: number;
  sample: ImuSample;
};

export type Recording = {
  /** When the recording started, as an ISO date string. */
  startedAtIso: string;
  source: SensorSource;
  rows: RecordingRow[];
};

/** Key numbers of a recording, shown after stopping and in the history list. */
export type RecordingSummary = {
  durationS: number;
  sampleCount: number;
  maxEwmaDeg: number;
  maxFusedDeg: number;
};

/** A recording in the database, without its rows (those are only loaded to export it). */
export type SavedRecordingInfo = RecordingSummary & {
  id: number;
  startedAtIso: string;
  source: SensorSource;
};

/** Every failure in the app is one of these, so the UI handles errors in one way. */
export type AppErrorKind = 'sensorUnavailable' | 'sensorFailed' | 'exportFailed' | 'storageFailed';

export type AppError = { kind: AppErrorKind; message: string };

/** Call to stop a running sensor subscription. */
export type StopFunction = () => void;
