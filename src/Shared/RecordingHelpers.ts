import type { Recording, RecordingRow } from '@/Shared/Types';

// Pure logic for recordings: CSV text, file names and summaries. Shared by Measure and History.

export type CsvFormat = { separator: string; decimalMark: string };

/** Excel with Nordic/European settings (like Icelandic or Swedish) expects ';' and a decimal comma. */
export const EXCEL_NORDIC_CSV: CsvFormat = { separator: ';', decimalMark: ',' };
export const STANDARD_CSV: CsvFormat = { separator: ',', decimalMark: '.' };

export const CSV_HEADER = [
  'time_s',
  'alg1_ewma_deg',
  'alg2_fused_deg',
  'acc_angle_deg',
  'acc_x_g',
  'acc_y_g',
  'acc_z_g',
  'gyro_x_rad_s',
  'gyro_y_rad_s',
  'gyro_z_rad_s',
];

export type RecordingSummary = {
  durationS: number;
  sampleCount: number;
  maxEwmaDeg: number;
  maxFusedDeg: number;
};

export function Format_Number(value: number, decimals: number, format: CsvFormat): string {
  return value.toFixed(decimals).replace('.', format.decimalMark);
}

/** Angles and time first (what the lab asks for), then the raw sensor data for checking and tuning. */
export function Format_Csv(recording: Recording, format: CsvFormat = EXCEL_NORDIC_CSV): string {
  const lines = recording.rows.map((row) =>
    [
      Format_Number(row.timeMs / 1000, 3, format),
      Format_Number(row.ewmaDeg, 2, format),
      Format_Number(row.fusedDeg, 2, format),
      Format_Number(row.accelDeg, 2, format),
      Format_Number(row.sample.accelerationG.x, 4, format),
      Format_Number(row.sample.accelerationG.y, 4, format),
      Format_Number(row.sample.accelerationG.z, 4, format),
      Format_Number(row.sample.rotationRadPerS.x, 4, format),
      Format_Number(row.sample.rotationRadPerS.y, 4, format),
      Format_Number(row.sample.rotationRadPerS.z, 4, format),
    ].join(format.separator),
  );
  return [CSV_HEADER.join(format.separator), ...lines].join('\n') + '\n';
}

/** e.g. "elevation_phone_2026-12-03_14-05-22.csv": sortable, and no ':' (not allowed in file names). */
export function Format_FileName(recording: Recording): string {
  const stamp = recording.startedAtIso.slice(0, 19).replace('T', '_').replace(/:/g, '-');
  return `elevation_${recording.source}_${stamp}.csv`;
}

export function Calc_RecordingSummary(rows: RecordingRow[]): RecordingSummary {
  if (rows.length === 0) return { durationS: 0, sampleCount: 0, maxEwmaDeg: 0, maxFusedDeg: 0 };
  // A loop instead of Math.max(...rows): spreading tens of thousands of values can overflow the stack.
  let maxEwmaDeg = -Infinity;
  let maxFusedDeg = -Infinity;
  for (const row of rows) {
    maxEwmaDeg = Math.max(maxEwmaDeg, row.ewmaDeg);
    maxFusedDeg = Math.max(maxFusedDeg, row.fusedDeg);
  }
  return { durationS: rows[rows.length - 1].timeMs / 1000, sampleCount: rows.length, maxEwmaDeg, maxFusedDeg };
}
