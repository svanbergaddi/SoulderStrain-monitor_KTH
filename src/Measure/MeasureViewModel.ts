import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppError, ImuSample, Recording, RecordingRow, RecordingSummary, StopFunction, Vector3 } from '@/Shared/Types';
import { Device_CheckPhoneImu, Device_StartPhoneImu } from '@/Measure/PhoneSensorService';
import { Calc_Calibration, Calc_NextAngles, type AngleState } from '@/Measure/AngleHelpers';
import { Calc_RecordingSummary, Format_Csv, Format_FileName } from '@/Shared/RecordingHelpers';
import { Device_ExportTextFile } from '@/Shared/ExportService';
import { Calc_ChartPoints, LIVE_WINDOW_S, type ChartPoint } from '@/Shared/ChartHelpers';
import { Storage_SaveRecording } from '@/Shared/RecordingStorageService';

// Main process for the Measure section: owns the state, runs the steps, never draws anything.
// Steps: check sensors → idle (strap the phone on) → countdown → calibrate → recording → finished (saved to the database) → export.
// Calibration happens after Start, once the phone is strapped on: strapping it on changes its orientation.

export type MeasureStatus = 'checking' | 'idle' | 'countdown' | 'calibrating' | 'recording' | 'finished' | 'error';

/** Saving to the database happens by itself after stopping; 'none' = nothing to save (empty recording). */
export type SaveStatus = 'none' | 'saving' | 'saved' | 'failed';

export type MeasureState = {
  status: MeasureStatus;
  error: AppError | null;
  countdownS: number;
  /** True after a calibration attempt was rejected because the arm moved. */
  calibrationMoved: boolean;
  latestSample: ImuSample | null;
  angles: AngleState | null;
  sampleRateHz: number;
  recordingElapsedS: number;
  /** Thinned points for the chart: the live window while recording, the whole recording after. */
  chartPoints: ChartPoint[];
  /** True if the recording hit MAX_RECORDING_MS and was stopped by the app. */
  stoppedAutomatically: boolean;
  /** The finished recording, kept until the user starts a new one. */
  recording: Recording | null;
  summary: RecordingSummary | null;
  isExporting: boolean;
  exportError: AppError | null;
  saveStatus: SaveStatus;
  saveError: AppError | null;
};

/** Time to let the arm hang still after tapping Start (tapping moves the arm). */
export const COUNTDOWN_S = 3;
/** How long the arm must hang still to calibrate. */
export const CALIBRATION_DURATION_MS = 1500;
/** Recordings are kept in memory (~50 rows/s), so cap them to protect the phone's memory. */
export const MAX_RECORDING_MS = 30 * 60 * 1000;

// Sensors deliver ~50 samples/s; redrawing the screen that often is wasteful,
// so the screen is refreshed at 10 Hz from the latest values kept in refs.
const SCREEN_REFRESH_MS = 100;

const INITIAL_STATE: MeasureState = {
  status: 'checking',
  error: null,
  countdownS: 0,
  calibrationMoved: false,
  latestSample: null,
  angles: null,
  sampleRateHz: 0,
  recordingElapsedS: 0,
  chartPoints: [],
  stoppedAutomatically: false,
  recording: null,
  summary: null,
  isExporting: false,
  exportError: null,
  saveStatus: 'none',
  saveError: null,
};

export function useMeasureViewModel() {
  const [state, setState] = useState<MeasureState>(INITIAL_STATE);

  // Sensor callbacks run 50×/s and must see the current step immediately,
  // so their working data lives in refs, not in React state.
  const statusRef = useRef<MeasureStatus>('checking');
  const latestSampleRef = useRef<ImuSample | null>(null);
  const anglesRef = useRef<AngleState | null>(null);
  const restGravityRef = useRef<Vector3 | null>(null);
  const calibrationSamplesRef = useRef<ImuSample[]>([]);
  const recordingRowsRef = useRef<RecordingRow[]>([]);
  const recordingStartedAtIsoRef = useRef('');
  const sampleCountRef = useRef(0);
  const stopSensorRef = useRef<StopFunction | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isScreenOpenRef = useRef(false);
  const isExportingRef = useRef(false);
  /** The recording being saved or already saved: stops the same recording being saved twice. */
  const savedRecordingRef = useRef<Recording | null>(null);

  /** Changes the step in both places: the ref for the sensor callback, the state for the screen. */
  const Process_SetStatus = useCallback((status: MeasureStatus, changes: Partial<MeasureState> = {}) => {
    statusRef.current = status;
    setState((previous) => ({ ...previous, ...changes, status }));
  }, []);

  const Process_StopSensor = useCallback(() => {
    stopSensorRef.current?.();
    stopSensorRef.current = null;
  }, []);

  const Process_ClearCountdown = useCallback(() => {
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    countdownTimerRef.current = null;
  }, []);

  /** Saves the finished recording in the database. Runs on after leaving the screen, so the data is never lost. */
  const Process_SaveRecording = useCallback(async (recording: Recording, summary: RecordingSummary) => {
    if (recording.rows.length === 0 || savedRecordingRef.current === recording) return; // nothing to save, or already done
    savedRecordingRef.current = recording;
    setState((previous) => ({ ...previous, saveStatus: 'saving', saveError: null }));
    let saveError: AppError | null = null;
    try {
      await Storage_SaveRecording(recording, summary);
    } catch (error) {
      saveError = { kind: 'storageFailed', message: `Could not save to history: ${String(error)}` };
      savedRecordingRef.current = null; // allow "Try again"
    }
    if (!isScreenOpenRef.current) return;
    // Only show the result if the screen still shows this recording (not a newer one).
    setState((previous) =>
      previous.recording === recording ? { ...previous, saveStatus: saveError ? 'failed' : 'saved', saveError } : previous,
    );
  }, []);

  const Process_StopRecording = useCallback(
    (stoppedAutomatically = false) => {
      if (statusRef.current !== 'recording') return; // already stopped (e.g. double tap)
      Process_StopSensor(); // nothing more to measure until the user starts a new recording
      const recording: Recording = {
        startedAtIso: recordingStartedAtIsoRef.current,
        source: 'phone',
        rows: recordingRowsRef.current,
      };
      const summary = Calc_RecordingSummary(recording.rows);
      Process_SetStatus('finished', {
        recording,
        summary,
        chartPoints: Calc_ChartPoints(recording.rows, 0),
        stoppedAutomatically,
        exportError: null,
      });
      void Process_SaveRecording(recording, summary);
    },
    [Process_StopSensor, Process_SetStatus, Process_SaveRecording],
  );

  /** Collects samples until the calibration window is full; if the arm was still, recording starts. */
  const Process_CalibrationSample = useCallback(
    (sample: ImuSample) => {
      const samples = calibrationSamplesRef.current;
      samples.push(sample);
      if (sample.timestampMs - samples[0].timestampMs < CALIBRATION_DURATION_MS) return;

      const result = Calc_Calibration(samples);
      calibrationSamplesRef.current = [];
      if (result.kind !== 'ok') {
        // Moved (or too few samples): just try again with the next window.
        setState((previous) => ({ ...previous, calibrationMoved: result.kind === 'moving' }));
        return;
      }
      restGravityRef.current = result.restGravity;
      anglesRef.current = null; // angles start fresh from the new rest position
      recordingRowsRef.current = [];
      recordingStartedAtIsoRef.current = new Date().toISOString();
      Process_SetStatus('recording', { calibrationMoved: false, recordingElapsedS: 0, chartPoints: [] });
    },
    [Process_SetStatus],
  );

  const Process_HandleSample = useCallback(
    (sample: ImuSample) => {
      latestSampleRef.current = sample;
      sampleCountRef.current += 1;

      if (statusRef.current === 'calibrating') {
        Process_CalibrationSample(sample);
        return;
      }
      const restGravity = restGravityRef.current;
      if (statusRef.current !== 'recording' || restGravity === null) return;

      // Every sample goes through the algorithms, even though the screen only shows every fifth.
      const angles = Calc_NextAngles(anglesRef.current, sample, restGravity);
      anglesRef.current = angles;

      const rows = recordingRowsRef.current;
      const startMs = rows.length > 0 ? rows[0].sample.timestampMs : sample.timestampMs;
      const timeMs = sample.timestampMs - startMs;
      rows.push({ timeMs, accelDeg: angles.accelDeg, ewmaDeg: angles.ewmaDeg, fusedDeg: angles.fusedDeg, sample });

      if (timeMs >= MAX_RECORDING_MS) {
        // Stop after this callback has returned, not from inside the sensor's own listener.
        setTimeout(() => Process_StopRecording(true), 0);
      }
    },
    [Process_CalibrationSample, Process_StopRecording],
  );

  /** Checks and starts the sensors, then waits in "idle" for the user to strap the phone on. */
  const Process_StartSensor = useCallback(async () => {
    Process_ClearCountdown();
    Process_StopSensor(); // never run two subscriptions at once
    restGravityRef.current = null;
    anglesRef.current = null;
    statusRef.current = 'checking';
    setState((previous) => ({ ...INITIAL_STATE, sampleRateHz: previous.sampleRateHz }));

    const error = await Device_CheckPhoneImu();
    // The user may have left the screen while we were checking: don't start sensors then.
    if (!isScreenOpenRef.current) return;
    if (error) {
      Process_SetStatus('error', { error });
      return;
    }
    stopSensorRef.current = Device_StartPhoneImu(Process_HandleSample);
    Process_SetStatus('idle');
  }, [Process_ClearCountdown, Process_StopSensor, Process_SetStatus, Process_HandleSample]);

  /** Start: countdown so the arm can settle after the tap, then calibrate, then record. */
  const Process_StartRecording = useCallback(() => {
    if (statusRef.current !== 'idle') return;
    Process_SetStatus('countdown', { countdownS: COUNTDOWN_S });
    let remainingS = COUNTDOWN_S;
    countdownTimerRef.current = setInterval(() => {
      remainingS -= 1;
      if (remainingS > 0) {
        setState((previous) => ({ ...previous, countdownS: remainingS }));
        return;
      }
      Process_ClearCountdown();
      calibrationSamplesRef.current = [];
      Process_SetStatus('calibrating', { calibrationMoved: false });
    }, 1000);
  }, [Process_SetStatus, Process_ClearCountdown]);

  /** Cancel during countdown or calibration: back to idle, nothing recorded. */
  const Process_Cancel = useCallback(() => {
    Process_ClearCountdown();
    calibrationSamplesRef.current = [];
    Process_SetStatus('idle', { calibrationMoved: false });
  }, [Process_ClearCountdown, Process_SetStatus]);

  const Process_ExportCsv = useCallback(async () => {
    const recording = state.recording;
    // Guard against a double tap starting two exports (and two share sheets).
    if (recording === null || isExportingRef.current) return;
    isExportingRef.current = true;
    setState((previous) => ({ ...previous, isExporting: true, exportError: null }));

    const error = await Device_ExportTextFile(Format_FileName(recording), Format_Csv(recording));

    isExportingRef.current = false;
    if (!isScreenOpenRef.current) return;
    setState((previous) => ({ ...previous, isExporting: false, exportError: error }));
  }, [state.recording]);

  /** "Try again" after a failed save. */
  const Process_RetrySave = useCallback(() => {
    if (state.recording && state.summary) void Process_SaveRecording(state.recording, state.summary);
  }, [state.recording, state.summary, Process_SaveRecording]);

  // Start the sensors when the screen opens; stop everything when it closes.
  useEffect(() => {
    isScreenOpenRef.current = true;
    void Process_StartSensor();
    return () => {
      isScreenOpenRef.current = false;
      Process_ClearCountdown();
      Process_StopSensor();
    };
  }, [Process_StartSensor, Process_ClearCountdown, Process_StopSensor]);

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
      const rows = recordingRowsRef.current;
      const isRecording = statusRef.current === 'recording' && rows.length > 0;
      const recordedMs = isRecording ? rows[rows.length - 1].timeMs : 0;
      setState((previous) => ({
        ...previous,
        latestSample: latestSampleRef.current,
        angles: anglesRef.current,
        sampleRateHz: sampleRateHz ?? previous.sampleRateHz,
        recordingElapsedS: isRecording ? recordedMs / 1000 : previous.recordingElapsedS,
        // Only the last LIVE_WINDOW_S seconds are thinned and copied, so this stays cheap in long recordings.
        chartPoints: isRecording ? Calc_ChartPoints(rows, recordedMs - LIVE_WINDOW_S * 1000) : previous.chartPoints,
      }));
    }, SCREEN_REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  return {
    state,
    Process_Retry: Process_StartSensor,
    Process_StartRecording,
    Process_Cancel,
    Process_StopRecording: () => Process_StopRecording(false),
    Process_ExportCsv,
    Process_RetrySave,
    Process_NewRecording: Process_StartSensor,
  };
}
