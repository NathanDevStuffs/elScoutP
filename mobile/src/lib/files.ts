/* Getting data out of (and into) the app as files. */
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export type ShareOutcome = 'shared' | 'copied' | 'failed';

/**
 * Writes `text` to a file and opens the share sheet, so it can go to Drive,
 * Gmail, Files, Nearby Share … If sharing isn't possible (e.g. in a web
 * browser) the text is copied to the clipboard instead.
 */
export async function shareTextFile(filename: string, text: string, mimeType: string): Promise<ShareOutcome> {
  try {
    if (Platform.OS !== 'web' && (await Sharing.isAvailableAsync())) {
      const file = new File(Paths.cache, filename);
      file.create({ overwrite: true });
      await file.write(text);
      await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
      return 'shared';
    }
    await Clipboard.setStringAsync(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}

/** Let the user pick a file and return its text (null if they cancel). */
export async function pickTextFile(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', 'application/octet-stream', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  if (Platform.OS === 'web' && asset.file) return asset.file.text();
  return new File(asset.uri).text();
}
