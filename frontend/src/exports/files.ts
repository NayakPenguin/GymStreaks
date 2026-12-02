import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { IMPORT_LIMIT_BYTES } from './workoutFormat';

export async function downloadFile(bytes: Uint8Array, name: string, mime: string) {
  if (Platform.OS === 'web') {
    const blob = new Blob([new Uint8Array(bytes).buffer], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return;
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true }); file.write(bytes);
  if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: `Save ${name}` });
}

// Saves a file to the phone instead of opening the share sheet.
// - Web: a normal browser download.
// - Android: into a folder the user picks once (Downloads is suggested); later saves go straight there.
// - iOS has no Downloads folder: the system sheet opens so the file can go to Files ("Save to Files").
// Returns where it went, or 'cancelled' if the folder picker was closed.
const SAVE_DIR_KEY = 'gymstreaks.saveDir';
const DOWNLOADS = 'content://com.android.externalstorage.documents/tree/primary%3ADownload';
export type SaveResult = 'downloaded' | 'saved' | 'shared' | 'cancelled';
export async function saveFile(bytes: Uint8Array, name: string, mime: string): Promise<SaveResult> {
  if (Platform.OS === 'web') {
    await downloadFile(bytes, name, mime);
    return 'downloaded';
  }
  if (Platform.OS === 'android') {
    const write = (dir: Directory) => {
      const file = dir.createFile(name, mime);
      file.write(bytes);
    };
    const saved = await AsyncStorage.getItem(SAVE_DIR_KEY).catch(() => null);
    if (saved) {
      try {
        write(new Directory(saved));
        return 'saved';
      } catch {
        // folder gone or permission revoked: ask again below
      }
    }
    let dir: Directory;
    try {
      dir = await Directory.pickDirectoryAsync(DOWNLOADS);
    } catch {
      return 'cancelled';
    }
    write(dir);
    await AsyncStorage.setItem(SAVE_DIR_KEY, dir.uri).catch(() => {});
    return 'saved';
  }
  await downloadFile(bytes, name, mime);
  return 'shared';
}

export async function pickWorkoutJson(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/json', 'text/plain'], multiple: false, copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset.name.toLowerCase().endsWith('.json')) throw new Error('Choose a .json file. Excel and PDF imports are not supported yet.');
  if ((asset.size ?? 0) > IMPORT_LIMIT_BYTES) throw new Error('JSON file must be smaller than 2 MB.');
  return Platform.OS === 'web' && asset.file ? asset.file.text() : new File(asset.uri).text();
}
