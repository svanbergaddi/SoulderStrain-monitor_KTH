import type { Recording, RecordingRow, RecordingSummary, SavedRecordingInfo, SensorSource } from '@/Shared/Types';

// Pure logic for recordings: CSV text, file names, summaries and the database format. Shared by Measure and History.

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

/** Number of values per row in the database: see Format_RowsJson. */
export const ROW_FIELD_COUNT = 11;

/**
 * Rows → JSON for the database. Each row is a plain array
 * [timeMs, accelDeg, ewmaDeg, fusedDeg, timestampMs, accX, accY, accZ, gyroX, gyroY, gyroZ]:
 * without the field names a long recording takes about half the space.
 */
export function Format_RowsJson(rows: RecordingRow[]): string {
  return JSON.stringify(
    rows.map((row) => {
      const acc = row.sample.accelerationG;
      const gyro = row.sample.rotationRadPerS;
      return [row.timeMs, row.accelDeg, row.ewmaDeg, row.fusedDeg, row.sample.timestampMs, acc.x, acc.y, acc.z, gyro.x, gyro.y, gyro.z];
    }),
  );
}

/** JSON from the database → rows. Null if anything is wrong: better no export than a CSV with wrong values. */
export function Parse_RowsJson(text: string): RecordingRow[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!Array.isArray(data)) return null;

  const rows: RecordingRow[] = [];
  for (const item of data) {
    if (!Array.isArray(item) || item.length !== ROW_FIELD_COUNT || !item.every(Calc_IsNumber)) return null;
    const [timeMs, accelDeg, ewmaDeg, fusedDeg, timestampMs, accX, accY, accZ, gyroX, gyroY, gyroZ] = item as number[];
    rows.push({
      timeMs,
      accelDeg,
      ewmaDeg,
      fusedDeg,
      sample: { timestampMs, accelerationG: { x: accX, y: accY, z: accZ }, rotationRadPerS: { x: gyroX, y: gyroY, z: gyroZ } },
    });
  }
  return rows;
}

/** One row of the database's list query → our model. Null if a field is missing or has the wrong type. */
export function Parse_SavedRecordingInfo(dbRow: unknown): SavedRecordingInfo | null {
  if (typeof dbRow !== 'object' || dbRow === null) return null;
  const row = dbRow as Record<string, unknown>;
  const { id, started_at: startedAtIso, source } = row;
  const durationS = row.duration_s;
  const sampleCount = row.sample_count;
  const maxEwmaDeg = row.max_ewma_deg;
  const maxFusedDeg = row.max_fused_deg;
  if (
    !Calc_IsNumber(id) ||
    typeof startedAtIso !== 'string' ||
    !Calc_IsSensorSource(source) ||
    !Calc_IsNumber(durationS) ||
    !Calc_IsNumber(sampleCount) ||
    !Calc_IsNumber(maxEwmaDeg) ||
    !Calc_IsNumber(maxFusedDeg)
  ) {
    return null;
  }
  return { id, startedAtIso, source, durationS, sampleCount, maxEwmaDeg, maxFusedDeg };
}

function Calc_IsNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function Calc_IsSensorSource(value: unknown): value is SensorSource {
  return value === 'phone' || value === 'movesense';
}

/** ISO date → local "2026-12-03 15:33" for the history list. */
export function Format_DateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 31 → "31 s", 125 → "2 min 05 s". */
export function Format_Duration(durationS: number): string {
  const totalS = Math.round(durationS);
  if (totalS < 60) return `${totalS} s`;
  return `${Math.floor(totalS / 60)} min ${String(totalS % 60).padStart(2, '0')} s`;
}
