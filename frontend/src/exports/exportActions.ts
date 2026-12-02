import { Asset } from 'expo-asset';
import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans';
import { strToU8 } from 'fflate';
import { Workout } from '../data';
import { Profile, Session } from '../progress';
import { StrengthOverview } from '../strength';
import { exportWorkoutData, parseWorkoutFile } from './workoutFormat';
import { saveFile } from './files';
import { buildWorkoutWorkbook } from './workbook';
import { buildProgressPdf, buildWorkoutPdf } from './pdfReports';

let fontBytes: Promise<Uint8Array> | undefined;
const pdfFont = () => fontBytes ??= (async () => {
  const asset = Asset.fromModule(DMSans_400Regular); await asset.downloadAsync();
  if (Platform.OS !== 'web') return new File(asset.localUri ?? asset.uri).bytes();
  const response = await fetch(asset.uri);
  if (!response.ok) throw new Error('Could not load the PDF font. Please try again.');
  return new Uint8Array(await response.arrayBuffer());
})().catch((error) => { fontBytes = undefined; throw error; });

// Saves the plans as a file on the phone (same flow as the progress report). Returns where it went.
export async function exportWorkouts(workouts: Workout[], format: 'json' | 'xlsx' | 'pdf') {
  const source = JSON.stringify(exportWorkoutData(workouts), null, 2);
  parseWorkoutFile(source); // Never write corrupt or unfinished set targets into an export.
  if (format === 'json') return saveFile(strToU8(source), 'gymstreaks-workouts.json', 'application/json');
  if (format === 'xlsx') return saveFile(buildWorkoutWorkbook(workouts), 'gymstreaks-workouts.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const bytes = await cachedPdf('workouts', { v: 1, workouts }, async () => buildWorkoutPdf(workouts, await pdfFont()));
  return saveFile(bytes, WORKOUTS_PDF_NAME, 'application/pdf');
}

// Built PDFs are kept (in memory, and on the phone in the cache folder) under a fingerprint of their contents:
// downloading again with nothing new reuses the last file instantly instead of rebuilding it.
const built = new Map<string, Uint8Array>();
const fingerprint = (value: unknown) => {
  const text = JSON.stringify(value);
  let h = 2166136261; // FNV-1a
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `${(h >>> 0).toString(36)}-${text.length.toString(36)}`;
};
async function cachedPdf(kind: string, inputs: unknown, build: () => Promise<Uint8Array>): Promise<Uint8Array> {
  const key = `${kind}-${fingerprint(inputs)}`;
  const inMemory = built.get(key);
  if (inMemory) return inMemory;
  const onDisk = Platform.OS === 'web' ? null : new File(Paths.cache, `pdf-cache-${key}.pdf`);
  try {
    if (onDisk?.exists) {
      const bytes = await onDisk.bytes();
      built.set(key, bytes);
      return bytes;
    }
  } catch {
    // unreadable cache: rebuild below
  }
  const bytes = await build();
  built.clear(); // keep only the latest report of each run
  built.set(key, bytes);
  try {
    if (onDisk) {
      for (const old of Paths.cache.list()) if (old instanceof File && old.name.startsWith(`pdf-cache-${kind}-`)) old.delete();
      onDisk.create({ overwrite: true });
      onDisk.write(bytes);
    }
  } catch {
    // caching is best-effort
  }
  return bytes;
}

export const PROGRESS_PDF_NAME = 'gymstreaks-progress.pdf';
export const WORKOUTS_PDF_NAME = 'gymstreaks-workouts.pdf';
export async function exportProgress(profile: Profile, sessions: Session[], strength: StrengthOverview | null) {
  const inputs = { v: 1, name: profile.name, w: profile.weight, h: profile.height, sessions, strength };
  const bytes = await cachedPdf('progress', inputs, async () => buildProgressPdf(profile, sessions, strength, await pdfFont()));
  return saveFile(bytes, PROGRESS_PDF_NAME, 'application/pdf');
}
