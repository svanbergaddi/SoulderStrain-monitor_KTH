import {
  CSV_HEADER,
  Calc_RecordingSummary,
  EXCEL_NORDIC_CSV,
  Format_Csv,
  Format_DateTime,
  Format_Duration,
  Format_FileName,
  Format_RowsJson,
  Parse_RowsJson,
  Parse_SavedRecordingInfo,
  STANDARD_CSV,
} from '@/Shared/RecordingHelpers';
import type { Recording, RecordingRow } from '@/Shared/Types';

const row = (timeMs: number, ewmaDeg: number, fusedDeg: number): RecordingRow => ({
  timeMs,
  accelDeg: ewmaDeg,
  ewmaDeg,
  fusedDeg,
  sample: { timestampMs: 1000 + timeMs, accelerationG: { x: 0, y: 1, z: 0 }, rotationRadPerS: { x: 0.5, y: 0, z: 0 } },
});

const recording = (rows: RecordingRow[]): Recording => ({
  startedAtIso: '2026-12-03T14:05:22.123Z',
  source: 'phone',
  rows,
});

describe('Format_Csv', () => {
  it('header + one line per row', () => {
    const lines = Format_Csv(recording([row(0, 1, 2), row(20, 3, 4)])).trim().split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(CSV_HEADER.join(';'));
  });

  it('Nordic Excel format: ";" between columns, "," as decimal mark', () => {
    const line = Format_Csv(recording([row(1500, 45.678, 44.5)]), EXCEL_NORDIC_CSV).split('\n')[1];
    expect(line.startsWith('1,500;45,68;44,50;')).toBe(true);
  });

  it('standard format: "," between columns, "." as decimal mark', () => {
    const line = Format_Csv(recording([row(1500, 45.678, 44.5)]), STANDARD_CSV).split('\n')[1];
    expect(line.startsWith('1.500,45.68,44.50,')).toBe(true);
  });

  it('every line has the same number of columns as the header', () => {
    const lines = Format_Csv(recording([row(0, 1, 2)])).trim().split('\n');
    lines.forEach((line) => expect(line.split(';')).toHaveLength(CSV_HEADER.length));
  });

  it('empty recording gives only the header', () => {
    expect(Format_Csv(recording([])).trim()).toBe(CSV_HEADER.join(';'));
  });
});

describe('Format_FileName', () => {
  it('contains source and start time, without ":"', () => {
    expect(Format_FileName(recording([]))).toBe('elevation_phone_2026-12-03_14-05-22.csv');
  });
});

describe('Calc_RecordingSummary', () => {
  it('duration, sample count and the highest angle of each algorithm', () => {
    expect(Calc_RecordingSummary([row(0, 0, 0), row(5000, 88, 91), row(10000, 2, 1)])).toEqual({
      durationS: 10,
      sampleCount: 3,
      maxEwmaDeg: 88,
      maxFusedDeg: 91,
    });
  });

  it('empty recording gives zeros', () => {
    expect(Calc_RecordingSummary([]).sampleCount).toBe(0);
  });
});

describe('Format_RowsJson / Parse_RowsJson (database format)', () => {
  it('round trip gives back exactly the same rows', () => {
    const rows = [row(0, 0, 0), row(20, 12.345678, 13.5)];
    expect(Parse_RowsJson(Format_RowsJson(rows))).toEqual(rows);
  });

  it('empty recording round trips to no rows', () => {
    expect(Parse_RowsJson(Format_RowsJson([]))).toEqual([]);
  });

  it('broken JSON gives null', () => {
    expect(Parse_RowsJson('[[1,2,')).toBeNull();
  });

  it('a row with a missing value gives null', () => {
    expect(Parse_RowsJson('[[0,0,0,0,1000,0,1,0,0,0]]')).toBeNull();
  });

  it('a row with a non-number gives null', () => {
    expect(Parse_RowsJson('[[0,0,0,0,1000,0,1,0,0,0,"x"]]')).toBeNull();
  });
});

describe('Parse_SavedRecordingInfo', () => {
  const dbRow = {
    id: 7,
    started_at: '2026-12-03T14:33:12.000Z',
    source: 'phone',
    duration_s: 30.9,
    sample_count: 1543,
    max_ewma_deg: 84.5,
    max_fused_deg: 85,
  };

  it('database row → our model', () => {
    expect(Parse_SavedRecordingInfo(dbRow)).toEqual({
      id: 7,
      startedAtIso: '2026-12-03T14:33:12.000Z',
      source: 'phone',
      durationS: 30.9,
      sampleCount: 1543,
      maxEwmaDeg: 84.5,
      maxFusedDeg: 85,
    });
  });

  it('missing field gives null', () => {
    const { max_fused_deg: _, ...withoutMax } = dbRow;
    expect(Parse_SavedRecordingInfo(withoutMax)).toBeNull();
  });

  it('unknown source gives null', () => {
    expect(Parse_SavedRecordingInfo({ ...dbRow, source: 'garmin' })).toBeNull();
  });

  it('not an object gives null', () => {
    expect(Parse_SavedRecordingInfo(null)).toBeNull();
  });
});

describe('Format_DateTime', () => {
  it('shows local date and time', () => {
    const iso = new Date(2026, 11, 3, 15, 33, 12).toISOString();
    expect(Format_DateTime(iso)).toBe('2026-12-03 15:33');
  });

  it('invalid date is shown as it is', () => {
    expect(Format_DateTime('not a date')).toBe('not a date');
  });
});

describe('Format_Duration', () => {
  it('under a minute in seconds', () => {
    expect(Format_Duration(30.9)).toBe('31 s');
  });

  it('minutes and two-digit seconds', () => {
    expect(Format_Duration(125)).toBe('2 min 05 s');
  });
});
