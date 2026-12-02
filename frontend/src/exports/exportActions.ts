import { Asset } from 'expo-asset';
import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans';
import { strToU8 } from 'fflate';
import { Workout } from '../data';
import { Profile, Session } from '../progress';
import { StrengthOverview } from '../strength';
import { exportWorkoutData, parseWorkoutFile } from './workoutFormat';
import { downloadFile, saveFile } from './files';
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

export async function exportWorkouts(workouts: Workout[], format: 'json' | 'xlsx' | 'pdf') {
  const source = JSON.stringify(exportWorkoutData(workouts), null, 2);
  parseWorkoutFile(source); // Never write corrupt or unfinished set targets into an export.
  if (format === 'json') return downloadFile(strToU8(source), 'gymstreaks-workouts.json', 'application/json');
  if (format === 'xlsx') return downloadFile(buildWorkoutWorkbook(workouts), 'gymstreaks-workouts.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  return downloadFile(await buildWorkoutPdf(workouts, await pdfFont()), 'gymstreaks-workouts.pdf', 'application/pdf');
}

export const PROGRESS_PDF_NAME = 'gymstreaks-progress.pdf';
export async function exportProgress(profile: Profile, sessions: Session[], strength: StrengthOverview | null) {
  return saveFile(await buildProgressPdf(profile, sessions, strength, await pdfFont()), PROGRESS_PDF_NAME, 'application/pdf');
}
