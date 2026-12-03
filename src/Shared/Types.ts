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

export type SensorErrorKind = 'unavailable' | 'failed';

export type SensorError = { kind: SensorErrorKind; message: string };

/** Call to stop a running sensor subscription. */
export type StopFunction = () => void;
