import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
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

export async function pickWorkoutJson(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/json', 'text/plain'], multiple: false, copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset.name.toLowerCase().endsWith('.json')) throw new Error('Choose a .json file. Excel and PDF imports are not supported yet.');
  if ((asset.size ?? 0) > IMPORT_LIMIT_BYTES) throw new Error('JSON file must be smaller than 2 MB.');
  return Platform.OS === 'web' && asset.file ? asset.file.text() : new File(asset.uri).text();
}
