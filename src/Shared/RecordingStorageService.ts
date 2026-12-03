import * as SQLite from 'expo-sqlite';
import type { Recording, RecordingSummary, SavedRecordingInfo } from '@/Shared/Types';
import { Format_RowsJson, Parse_RowsJson, Parse_SavedRecordingInfo } from '@/Shared/RecordingHelpers';

// Outside world: the local SQLite database of recordings. No UI.
// These functions throw on failure; the ViewModels turn that into an AppError for the screen.

const DATABASE_NAME = 'recordings.db';

// One row per recording. The summary columns feed the history list; the big rows_json column
// is only read when one recording is exported, so the list stays fast.
const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS recordings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at TEXT NOT NULL,
  source TEXT NOT NULL,
  duration_s REAL NOT NULL,
  sample_count INTEGER NOT NULL,
  max_ewma_deg REAL NOT NULL,
  max_fused_deg REAL NOT NULL,
  rows_json TEXT NOT NULL
);`;

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Opens the database once and reuses it; creates the table the first time. */
function Storage_OpenDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (databasePromise === null) {
    const opening = (async () => {
      const database = await SQLite.openDatabaseAsync(DATABASE_NAME);
      await database.execAsync(CREATE_TABLE_SQL);
      return database;
    })();
    // If opening fails, forget it, so "Try again" really tries again.
    opening.catch(() => {
      databasePromise = null;
    });
    databasePromise = opening;
  }
  return databasePromise;
}

/** Saves a finished recording and returns its id. Values go in as `?` parameters, never pasted into the SQL. */
export async function Storage_SaveRecording(recording: Recording, summary: RecordingSummary): Promise<number> {
  const database = await Storage_OpenDatabase();
  const result = await database.runAsync(
    `INSERT INTO recordings (started_at, source, duration_s, sample_count, max_ewma_deg, max_fused_deg, rows_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    recording.startedAtIso,
    recording.source,
    summary.durationS,
    summary.sampleCount,
    summary.maxEwmaDeg,
    summary.maxFusedDeg,
    Format_RowsJson(recording.rows),
  );
  return result.lastInsertRowId;
}

/** All saved recordings, newest first, without their rows. */
export async function Storage_ListRecordings(): Promise<SavedRecordingInfo[]> {
  const database = await Storage_OpenDatabase();
  const dbRows = await database.getAllAsync<unknown>(
    `SELECT id, started_at, source, duration_s, sample_count, max_ewma_deg, max_fused_deg
     FROM recordings ORDER BY started_at DESC`,
  );
  // A row that doesn't parse is left out rather than shown with wrong values.
  return dbRows.map((dbRow) => Parse_SavedRecordingInfo(dbRow)).filter((info): info is SavedRecordingInfo => info !== null);
}

/** Loads the full recording (all rows) for one list entry. */
export async function Storage_LoadRecording(info: SavedRecordingInfo): Promise<Recording> {
  const database = await Storage_OpenDatabase();
  const dbRow = await database.getFirstAsync<{ rows_json: unknown }>('SELECT rows_json FROM recordings WHERE id = ?', info.id);
  if (dbRow === null) throw new Error('the recording no longer exists');
  const rows = typeof dbRow.rows_json === 'string' ? Parse_RowsJson(dbRow.rows_json) : null;
  if (rows === null) throw new Error('the saved data is damaged');
  return { startedAtIso: info.startedAtIso, source: info.source, rows };
}

export async function Storage_DeleteRecording(id: number): Promise<void> {
  const database = await Storage_OpenDatabase();
  await database.runAsync('DELETE FROM recordings WHERE id = ?', id);
}
