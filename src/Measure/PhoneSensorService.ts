import { Platform } from 'react-native';
import { Accelerometer, Gyroscope } from 'expo-sensors';
import type { AppError, ImuSample, StopFunction, Vector3 } from '@/Shared/Types';

// Outside world: talks to the phone's built-in accelerometer and gyroscope. No state, no UI.

export const PHONE_SAMPLE_INTERVAL_MS = 20; // 50 Hz: smooth enough for a 1 s arm raise.

// Our model uses the "up is positive" convention (phone upright → y = +1 g), like Android and Movesense.
// The iPhone reports the opposite (measured: upright → y = -1, flat screen-up → z = -1), so flip it.
// Android is not tested: we only run on an iPhone.
const ACCELERATION_SIGN = Platform.OS === 'ios' ? -1 : 1;

/** Returns null if both sensors exist, otherwise an error describing what is missing. */
export async function Device_CheckPhoneImu(): Promise<AppError | null> {
  try {
    const [hasAccelerometer, hasGyroscope] = await Promise.all([
      Accelerometer.isAvailableAsync(),
      Gyroscope.isAvailableAsync(),
    ]);
    if (!hasAccelerometer) return { kind: 'sensorUnavailable', message: 'This phone has no accelerometer.' };
    if (!hasGyroscope) return { kind: 'sensorUnavailable', message: 'This phone has no gyroscope.' };
    return null;
  } catch (error) {
    return { kind: 'sensorFailed', message: `Could not check the motion sensors: ${String(error)}` };
  }
}

/**
 * Streams combined IMU samples. The two sensors report separately, so each accelerometer
 * reading is paired with the latest gyroscope reading: one sample per accelerometer update.
 */
export function Device_StartPhoneImu(onSample: (sample: ImuSample) => void): StopFunction {
  let latestRotation: Vector3 = { x: 0, y: 0, z: 0 };

  Accelerometer.setUpdateInterval(PHONE_SAMPLE_INTERVAL_MS);
  Gyroscope.setUpdateInterval(PHONE_SAMPLE_INTERVAL_MS);

  const gyroscopeSubscription = Gyroscope.addListener(({ x, y, z }) => {
    latestRotation = { x, y, z };
  });

  const accelerometerSubscription = Accelerometer.addListener(({ x, y, z, timestamp }) => {
    onSample({
      timestampMs: timestamp * 1000, // expo-sensors timestamps are in seconds
      accelerationG: { x: x * ACCELERATION_SIGN, y: y * ACCELERATION_SIGN, z: z * ACCELERATION_SIGN },
      rotationRadPerS: latestRotation,
    });
  });

  return () => {
    accelerometerSubscription.remove();
    gyroscopeSubscription.remove();
  };
}
