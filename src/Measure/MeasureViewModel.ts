import { useCallback, useEffect, useRef, useState } from 'react';
import type { ImuSample, SensorError, StopFunction, Vector3 } from '@/Shared/Types';
import { Device_CheckPhoneImu, Device_StartPhoneImu } from '@/Measure/PhoneSensorService';
import { Calc_Calibration, Calc_NextAngles, type AngleState } from '@/Measure/AngleHelpers';

// Main process for the Measure section: owns the state, runs the steps, never draws anything.
// Steps: check sensors → calibrate (arm still at the side) → live angles.

export type MeasureStatus = 'checking' | 'calibrating' | 'live' | 'error';

export type MeasureState = {
  status: MeasureStatus;
  error: SensorError | null;
  /** True after a calibration attempt was rejected because the arm moved. */
  calibrationMoved: boolean;
  latestSample: ImuSample | null;
  angles: AngleState | null;
  sampleRateHz: number;
};

/** How long the arm must hang still to calibrate. */
export const CALIBRATION_DURATION_MS = 1500;

// Sensors deliver ~50 samples/s; redrawing the screen that often is wasteful,
// so the screen is refreshed at 10 Hz from the latest values kept in refs.
const SCREEN_REFRESH_MS = 100;

export function useMeasureViewModel() {
  const [state, setState] = useState<MeasureState>({
    status: 'checking',
    error: null,
    calibrationMoved: false,
    latestSample: null,
    angles: null,
    sampleRateHz: 0,
  });

  // Sensor callbacks run 50×/s, so their working data lives in refs, not in React state.
  const latestSampleRef = useRef<ImuSample | null>(null);
  const anglesRef = useRef<AngleState | null>(null);
  const restGravityRef = useRef<Vector3 | null>(null);
  const calibrationSamplesRef = useRef<ImuSample[]>([]);
  const sampleCountRef = useRef(0);
  const stopSensorRef = useRef<StopFunction | null>(null);
  const isScreenOpenRef = useRef(false);

  const Process_StopLive = useCallback(() => {
    stopSensorRef.current?.();
    stopSensorRef.current = null;
  }, []);

  /** Collects samples until the calibration window is full, then accepts or restarts it. */
  const Process_CalibrationSample = useCallback((sample: ImuSample) => {
    const samples = calibrationSamplesRef.current;
    samples.push(sample);
    if (sample.timestampMs - samples[0].timestampMs < CALIBRATION_DURATION_MS) return;

    const result = Calc_Calibration(samples);
    calibrationSamplesRef.current = [];
    if (result.kind === 'ok') {
      restGravityRef.current = result.restGravity;
      anglesRef.current = null; // angles start fresh from the new rest position
      setState((previous) => ({ ...previous, status: 'live', calibrationMoved: false }));
    } else {
      // Moved (or too few samples): just try again with the next window.
      setState((previous) => ({ ...previous, calibrationMoved: result.kind === 'moving' }));
    }
  }, []);

  const Process_HandleSample = useCallback(
    (sample: ImuSample) => {
      latestSampleRef.current = sample;
      sampleCountRef.current += 1;
      const restGravity = restGravityRef.current;
      if (restGravity === null) {
        Process_CalibrationSample(sample);
      } else {
        // Every sample goes through the algorithms, even though the screen only shows every fifth.
        anglesRef.current = Calc_NextAngles(anglesRef.current, sample, restGravity);
      }
    },
    [Process_CalibrationSample],
  );

  const Process_Calibrate = useCallback(() => {
    restGravityRef.current = null;
    calibrationSamplesRef.current = [];
    anglesRef.current = null;
    setState((previous) => ({ ...previous, status: 'calibrating', calibrationMoved: false, angles: null }));
  }, []);

  const Process_StartLive = useCallback(async () => {
    setState((previous) => ({ ...previous, status: 'checking', error: null }));

    const error = await Device_CheckPhoneImu();
    // The user may have left the screen while we were checking: don't start sensors then.
    if (!isScreenOpenRef.current) return;
    if (error) {
      setState((previous) => ({ ...previous, status: 'error', error }));
      return;
    }

    Process_StopLive(); // never run two subscriptions at once
    Process_Calibrate();
    stopSensorRef.current = Device_StartPhoneImu(Process_HandleSample);
  }, [Process_StopLive, Process_Calibrate, Process_HandleSample]);

  // Start when the screen opens, stop when it closes.
  useEffect(() => {
    isScreenOpenRef.current = true;
    void Process_StartLive();
    return () => {
      isScreenOpenRef.current = false;
      Process_StopLive();
    };
  }, [Process_StartLive, Process_StopLive]);

  // Copy the latest values into state at the screen refresh rate, and measure the real sample rate.
  useEffect(() => {
    let lastRateCheckMs = Date.now();
    const timer = setInterval(() => {
      const nowMs = Date.now();
      const elapsedMs = nowMs - lastRateCheckMs;
      let sampleRateHz: number | undefined;
      if (elapsedMs >= 1000) {
        sampleRateHz = Math.round((sampleCountRef.current * 1000) / elapsedMs);
        sampleCountRef.current = 0;
        lastRateCheckMs = nowMs;
      }
      setState((previous) => ({
        ...previous,
        latestSample: latestSampleRef.current,
        angles: anglesRef.current,
        sampleRateHz: sampleRateHz ?? previous.sampleRateHz,
      }));
    }, SCREEN_REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const Process_Retry = useCallback(() => {
    void Process_StartLive();
  }, [Process_StartLive]);

  return { state, Process_Retry, Process_Calibrate };
}
