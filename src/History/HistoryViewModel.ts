import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppError, SavedRecordingInfo } from '@/Shared/Types';
import { Storage_DeleteRecording, Storage_ListRecordings, Storage_LoadRecording } from '@/Shared/RecordingStorageService';
import { Format_Csv, Format_FileName } from '@/Shared/RecordingHelpers';
import { Device_ExportTextFile } from '@/Shared/ExportService';

// Main process for the History section: loads the saved recordings, exports or deletes one. Never draws anything.

export type HistoryStatus = 'loading' | 'ready' | 'error';

export type HistoryState = {
  status: HistoryStatus;
  recordings: SavedRecordingInfo[];
  /** Why the list could not be loaded (status 'error'). */
  error: AppError | null;
  /** The recording being exported or deleted; its buttons are disabled meanwhile. */
  busyId: number | null;
  /** A failed export or delete. The list itself is still fine, so it stays on screen. */
  actionError: AppError | null;
};

const INITIAL_STATE: HistoryState = { status: 'loading', recordings: [], error: null, busyId: null, actionError: null };

export function useHistoryViewModel() {
  const [state, setState] = useState<HistoryState>(INITIAL_STATE);

  /** Counts list loads, so only the newest answer is used if two overlap. */
  const loadCountRef = useRef(0);
  const busyIdRef = useRef<number | null>(null);
  const isScreenOpenRef = useRef(false);

  const Process_LoadRecordings = useCallback(async () => {
    loadCountRef.current += 1;
    const loadNumber = loadCountRef.current;
    // A reload (e.g. after delete) keeps the old list on screen instead of flashing a spinner.
    setState((previous) => ({ ...previous, status: previous.status === 'ready' ? 'ready' : 'loading', error: null }));

    let recordings: SavedRecordingInfo[] | null = null;
    let error: AppError | null = null;
    try {
      recordings = await Storage_ListRecordings();
    } catch (loadError) {
      error = { kind: 'storageFailed', message: `Could not read the saved recordings: ${String(loadError)}` };
    }
    // Ignore the answer if the screen closed or a newer load has started meanwhile.
    if (!isScreenOpenRef.current || loadNumber !== loadCountRef.current) return;
    setState((previous) =>
      recordings ? { ...previous, status: 'ready', recordings } : { ...previous, status: 'error', error },
    );
  }, []);

  /** Runs one export or delete at a time (a double tap is ignored). */
  const Process_RunAction = useCallback(async (id: number, action: () => Promise<AppError | null>) => {
    if (busyIdRef.current !== null) return;
    busyIdRef.current = id;
    setState((previous) => ({ ...previous, busyId: id, actionError: null }));
    const actionError = await action();
    busyIdRef.current = null;
    if (!isScreenOpenRef.current) return;
    setState((previous) => ({ ...previous, busyId: null, actionError }));
  }, []);

  const Process_ExportRecording = useCallback(
    (info: SavedRecordingInfo) =>
      Process_RunAction(info.id, async () => {
        try {
          const recording = await Storage_LoadRecording(info);
          return await Device_ExportTextFile(Format_FileName(recording), Format_Csv(recording));
        } catch (error) {
          return { kind: 'storageFailed', message: `Could not load the recording: ${String(error)}` };
        }
      }),
    [Process_RunAction],
  );

  /** Deletes without asking: the screen confirms first. */
  const Process_DeleteRecording = useCallback(
    (info: SavedRecordingInfo) =>
      Process_RunAction(info.id, async () => {
        try {
          await Storage_DeleteRecording(info.id);
        } catch (error) {
          return { kind: 'storageFailed', message: `Could not delete the recording: ${String(error)}` };
        }
        // Reload from the database, so the list shows what is really saved.
        void Process_LoadRecordings();
        return null;
      }),
    [Process_RunAction, Process_LoadRecordings],
  );

  // A new History screen is created on every visit, so loading once on open is enough.
  useEffect(() => {
    isScreenOpenRef.current = true;
    void Process_LoadRecordings();
    return () => {
      isScreenOpenRef.current = false;
    };
  }, [Process_LoadRecordings]);

  return { state, Process_LoadRecordings, Process_ExportRecording, Process_DeleteRecording };
}
