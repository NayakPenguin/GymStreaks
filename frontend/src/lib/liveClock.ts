// The live workout clock pauses 15 minutes after the app is left. What's stored per workout on the phone:
//   startedAt  when the workout "began", pushed forward by every pause, so (now − startedAt) is the active time
//   seenAt     the last moment the app was open with the workout running
// A pause is the time away beyond the first 15 minutes. If the app was closed (not just in the background), the
// next launch finds this record and applies the same rule.
import AsyncStorage from '@react-native-async-storage/async-storage';

export const PAUSE_AFTER_MS = 15 * 60 * 1000;

export type LiveClock = { startedAt: number; seenAt: number };

// Time to take off the clock after being away from `seenAt` until `now`.
export const pausedFor = (seenAt: number, now: number) => Math.max(0, now - seenAt - PAUSE_AFTER_MS);

// Active seconds so far: the clock stops PAUSE_AFTER_MS after the app was last seen.
export const activeSeconds = (clock: LiveClock, now: number) =>
  Math.max(0, Math.round((Math.min(now, clock.seenAt + PAUSE_AFTER_MS) - clock.startedAt) / 1000));

// Coming back after `seenAt`: the new start (pauses removed) and how long the workout was paused.
export function resume(clock: LiveClock, now: number): LiveClock & { paused: number } {
  const paused = pausedFor(clock.seenAt, now);
  return { startedAt: clock.startedAt + paused, seenAt: now, paused };
}

// "1 h 20 min", "25 min"
export function awayText(ms: number) {
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

const key = (sessionId: string) => `gymstreaks.liveClock.${sessionId}`;

export async function readClock(sessionId: string): Promise<LiveClock | null> {
  try {
    const raw = await AsyncStorage.getItem(key(sessionId));
    const v = raw ? (JSON.parse(raw) as LiveClock) : null;
    return v && Number.isFinite(v.startedAt) && Number.isFinite(v.seenAt) ? v : null;
  } catch {
    return null;
  }
}

export async function writeClock(sessionId: string, clock: LiveClock) {
  try {
    await AsyncStorage.setItem(key(sessionId), JSON.stringify(clock));
  } catch {
    // storage unavailable: the workout still runs, only the pause after a full close is lost
  }
}

export async function clearClock(sessionId: string) {
  try {
    await AsyncStorage.removeItem(key(sessionId));
  } catch {
    // ignore
  }
}
