import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { AppError } from '@/Shared/Types';

// Outside world: writes a file on the phone and opens the iOS share sheet. No state, no UI.

/** Writes text to a file in the app's cache folder and returns its URI. Overwrites an old file with the same name. */
export async function Storage_WriteTextFile(fileName: string, text: string): Promise<string> {
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(text);
  return file.uri;
}

/** Opens the share sheet (Save to Files, AirDrop, Mail…). Closing the sheet without choosing is not an error. */
export async function Device_ShareFile(uri: string): Promise<void> {
  await Sharing.shareAsync(uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: 'Export CSV' });
}

/** Writes and shares in one step. Returns null on success, otherwise an error for the UI. */
export async function Device_ExportTextFile(fileName: string, text: string): Promise<AppError | null> {
  try {
    if (!(await Sharing.isAvailableAsync())) {
      return { kind: 'exportFailed', message: 'Sharing is not available on this device.' };
    }
    const uri = await Storage_WriteTextFile(fileName, text);
    await Device_ShareFile(uri);
    return null;
  } catch (error) {
    return { kind: 'exportFailed', message: `Could not export the file: ${String(error)}` };
  }
}
