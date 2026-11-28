// Journal data: past workout sessions, body profile, and the numbers built from them
// (strength score, per-exercise history, progress). Sample data until the backend exists.
import { getExercise, LiveExercise, SessionSummary, SetType, Workout, seedWorkouts } from './data';

// ---------- Body profile ----------

export type Gender = 'Male' | 'Female' | 'Other';
export type Visibility = 'Private' | 'Friends' | 'Public';

export type Profile = {
  name: string;
  handle: string;
  tagline: string;
  weight: number; // kg
  height: number; // cm
  gender: Gender;
  age: number;
  visibility: Visibility;
  dateOfBirth?: string; // YYYY-MM-DD (age is worked out from it)
  weightUnit?: 'kg' | 'lb'; // how bodyweight is shown; always stored in kg
  heightUnit?: 'cm' | 'ft'; // how height is shown; always stored in cm
  goal?: string;
  experience?: string; // Beginner / Intermediate / Advanced
  weeklyGoal?: number; // training days per week
};

export const seedProfile: Profile = {
  name: 'Alex Park',
  handle: 'alexpark',
  tagline: 'Strength & Consistency',
  weight: 70,
  height: 173,
  gender: 'Male',
  age: 23,
  visibility: 'Private',
};

// ---------- Sessions ----------

export type SessionSet = { kg: number; reps: number; type: SetType };
export type SessionExercise = { exId: string; sets: SessionSet[] };
export type Session = {
  id: string;
  date: string; // YYYY-MM-DD
  workoutId: string;
  name: string;
  minutes: number;
  bodyweight: number;
  height: number;
  exercises: SessionExercise[];
};

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const dayLabel = (iso: string) => {
  const d = parseDate(iso);
  return `${SHORT_DAYS[d.getDay()]}, ${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`; // "Thu, Nov 27"
};
export const shortLabel = (iso: string) => {
  const d = parseDate(iso);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`; // "Nov 27"
};
export const longLabel = (iso: string) => {
  const d = parseDate(iso);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; // "Nov 27, 2026"
};

// Small deterministic "random" so the sample data looks natural but never changes.
const noise = (seed: string) => {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (h % 1000) / 1000;
};

const roundTo = (kg: number, step: number) => Math.round(kg / step) * step;

// Builds ~12 weeks of history: Push Mon, Pull Tue, Legs Thu, Back & Posterior Sat (some days skipped),
// with weights climbing from ~70% to the current plan weights.
function buildSeedSessions(): Session[] {
  const start = new Date(2026, 8, 1); // 1 Sep 2026
  const end = new Date(2026, 10, 27); // 27 Nov 2026
  const span = end.getTime() - start.getTime();
  const byDay: Record<number, Workout | undefined> = {
    1: seedWorkouts.find((w) => w.id === 'push'),
    2: seedWorkouts.find((w) => w.id === 'pull'),
    4: seedWorkouts.find((w) => w.id === 'legs'),
    6: seedWorkouts.find((w) => w.id === 'posterior'),
  };
  const sessions: Session[] = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const w = byDay[d.getDay()];
    const iso = isoDate(d);
    if (!w) continue;
    if (noise(iso + 'skip') < 0.12 && iso !== isoDate(end)) continue; // the odd missed day
    const t = (d.getTime() - start.getTime()) / span; // 0 → 1 over the period
    const bodyweight = Math.round((68.5 + 1.5 * t) * 10) / 10;
    const exercises: SessionExercise[] = w.exercises.map((e) => {
      const working = e.sets.filter((s) => s.type !== 'warmup');
      const target = Math.max(...working.map((s) => parseFloat(s.kg) || 0));
      const step = getExercise(e.exId).equipment === 'Barbell' ? 2.5 : 1;
      const kg = target > 0 ? roundTo(target * (0.68 + 0.32 * t), step) : 0;
      return {
        exId: e.exId,
        sets: working.map((s) => ({
          kg,
          reps: Math.max(1, (parseInt(s.reps, 10) || 8) - (target > 0 ? 0 : Math.round(3 * (1 - t)))),
          type: s.type,
        })),
      };
    });
    sessions.push({
      id: `seed-${iso}`,
      date: iso,
      workoutId: w.id,
      name: w.name,
      minutes: Math.round(40 + w.exercises.length * 3 + noise(iso) * 12),
      bodyweight,
      height: 173,
      exercises,
    });
  }
  return sessions.reverse(); // newest first
}

export const seedSessions: Session[] = buildSeedSessions();

// A finished live workout becomes a journal session (completed sets only).
export function sessionFromLive(workout: Workout, logged: LiveExercise[], summary: SessionSummary, profile: Profile): Session {
  return {
    id: `s-${Date.now().toString(36)}`,
    date: isoDate(new Date()),
    workoutId: workout.id,
    name: summary.name,
    minutes: summary.minutes,
    bodyweight: profile.weight,
    height: profile.height,
    exercises: logged
      .map((e) => ({
        exId: e.exId,
        sets: e.sets.filter((s) => s.done).map((s) => ({ kg: parseFloat(s.kg) || 0, reps: parseInt(s.reps, 10) || 0, type: s.type })),
      }))
      .filter((e) => e.sets.length > 0),
  };
}

// ---------- Numbers ----------

// Estimated one-rep max (Epley).
export const e1rm = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));

const working = (e: SessionExercise) => e.sets.filter((s) => s.type !== 'warmup');

// Heaviest working set (more reps breaks a tie).
export function topSet(e: SessionExercise): SessionSet | null {
  let best: SessionSet | null = null;
  for (const s of working(e)) if (!best || s.kg > best.kg || (s.kg === best.kg && s.reps > best.reps)) best = s;
  return best;
}

export const sessionVolume = (s: Session) =>
  Math.round(s.exercises.reduce((v, e) => v + working(e).reduce((a, x) => a + x.kg * x.reps, 0), 0));

// "3 × 8 · 60 kg"
export function setsSummary(e: SessionExercise) {
  const w = working(e);
  const top = topSet(e);
  if (!top) return '—';
  const reps = w.map((s) => s.reps);
  const sameReps = reps.every((r) => r === reps[0]);
  return `${w.length} × ${sameReps ? reps[0] : `${Math.min(...reps)}–${Math.max(...reps)}`} · ${top.kg > 0 ? `${top.kg} kg` : 'BW'}`;
}

// Change vs the previous session that had this exercise: "+5 kg", "+2 reps", "−2.5 kg" or null.
export function deltaVsPrevious(sessions: Session[], sessionIndex: number, exId: string): { text: string; up: boolean } | null {
  const current = sessions[sessionIndex].exercises.find((e) => e.exId === exId);
  if (!current) return null;
  for (let i = sessionIndex + 1; i < sessions.length; i++) {
    const prev = sessions[i].exercises.find((e) => e.exId === exId);
    if (!prev) continue;
    const a = topSet(current);
    const b = topSet(prev);
    if (!a || !b) return null;
    if (a.kg !== b.kg) {
      const d = Math.round((a.kg - b.kg) * 10) / 10;
      return { text: `${d > 0 ? '+' : '−'}${Math.abs(d)} kg`, up: d > 0 };
    }
    if (a.reps !== b.reps) return { text: `${a.reps > b.reps ? '+' : '−'}${Math.abs(a.reps - b.reps)} reps`, up: a.reps > b.reps };
    return null;
  }
  return null;
}

// Every logged session for one exercise, oldest first.
export function exerciseHistory(sessions: Session[], exId: string) {
  return sessions
    .filter((s) => s.exercises.some((e) => e.exId === exId))
    .map((s) => {
      const e = s.exercises.find((x) => x.exId === exId)!;
      const top = topSet(e)!;
      const w = working(e);
      return { date: s.date, sets: w.length, reps: top.reps, kg: top.kg, e1rm: e1rm(top.kg, top.reps) };
    })
    .reverse();
}

// Exercises that appear in the journal, most recently trained first.
export function journalExercises(sessions: Session[]) {
  const seen: string[] = [];
  for (const s of sessions) for (const e of s.exercises) if (!seen.includes(e.exId) && topSet(e)) seen.push(e.exId);
  return seen;
}

// Strength Score (0–100): your estimated 1-rep max on four key lifts, relative to bodyweight, compared with
// strong-lifter levels (bench 1.75×, squat 2.25×, deadlift 2.75×, overhead press 1.1× bodyweight).
export const SCORE_LIFTS: Record<string, number> = { bench: 1.75, squat: 2.25, deadlift: 2.75, ohp: 1.1 };

function scoreAt(sessions: Session[], uptoIso: string, bodyweight: number) {
  const ratios: number[] = [];
  for (const [exId, standard] of Object.entries(SCORE_LIFTS)) {
    let best = 0;
    for (const s of sessions) {
      if (s.date > uptoIso) continue;
      const e = s.exercises.find((x) => x.exId === exId);
      const top = e && topSet(e);
      if (top) best = Math.max(best, e1rm(top.kg, top.reps));
    }
    if (best > 0) ratios.push(Math.min(1, best / bodyweight / standard));
  }
  if (!ratios.length) return null;
  return Math.round((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 100);
}

// Score over time: one point every two weeks plus the latest session.
export function strengthSeries(sessions: Session[], bodyweight: number) {
  if (!sessions.length) return [];
  const dates = sessions.map((s) => s.date).sort();
  const first = parseDate(dates[0]);
  const last = dates[dates.length - 1];
  const points: { label: string; value: number; date: string }[] = [];
  for (let d = new Date(first); isoDate(d) < last; d.setDate(d.getDate() + 14)) {
    const iso = isoDate(d);
    const bw = sessions.find((s) => s.date <= iso)?.bodyweight ?? bodyweight;
    const v = scoreAt(sessions, iso, bw);
    if (v !== null) points.push({ label: shortLabel(iso), value: v, date: iso });
  }
  const v = scoreAt(sessions, last, bodyweight);
  if (v !== null) points.push({ label: shortLabel(last), value: v, date: last });
  return points;
}
