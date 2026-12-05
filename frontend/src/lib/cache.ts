// Last loaded data per account, kept on the phone so the app opens instantly and refreshes in the background.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Bootstrap } from './api';

const VERSION = 2; // Strength overview now uses body groups.
const key = (userId: string) => `gymstreaks.snapshot.v${VERSION}.${userId}`;

// liveSessionId: a workout was in progress when this was saved, so the next launch waits for it instead of showing Home.
export type Snapshot = Omit<Bootstrap, 'draft' | 'staleDrafts'> & { savedAt: number; liveSessionId?: string | null };

export async function readSnapshot(userId: string): Promise<Snapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    return raw ? (JSON.parse(raw) as Snapshot) : null;
  } catch {
    return null;
  }
}

export async function writeSnapshot(userId: string, data: Omit<Snapshot, 'savedAt'>) {
  try {
    await AsyncStorage.setItem(key(userId), JSON.stringify({ ...data, savedAt: Date.now() }));
  } catch {
    // storage full or unavailable — the app still works, it just loads from the network next time
  }
}

export async function clearSnapshot(userId: string) {
  try {
    await AsyncStorage.removeItem(key(userId));
  } catch {
    // ignore
  }
}
