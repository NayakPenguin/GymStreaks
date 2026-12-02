// Sample data and types so the front end works before there is a backend.

export type DayStatus = 'workout' | 'rest' | 'skipped' | 'none';
export type SetType = 'normal' | 'warmup' | 'drop';

// ---------- Exercise library ----------

export type Muscle = 'Chest' | 'Back' | 'Shoulders' | 'Arms' | 'Legs' | 'Core' | 'Conditioning';

export type LibraryExercise = {
  id: string; // also the photo key in exerciseImages.ts
  name: string;
  muscle: Muscle;
  equipment: string;
  kg: number; // default weight
  reps: number; // default reps
  sets: number; // default working sets
  fromCatalog?: boolean; // came from the backend catalog (no bundled photo)
};

export const MUSCLES: Muscle[] = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Conditioning'];

// Mutable: the backend catalog is added at sign-in (see lib/catalog.ts).
export const LIBRARY: LibraryExercise[] = [
  { id: 'bench', name: 'Barbell Bench Press', muscle: 'Chest', equipment: 'Barbell', kg: 60, reps: 8, sets: 3 },
  { id: 'incline-bench', name: 'Incline Barbell Bench Press', muscle: 'Chest', equipment: 'Barbell', kg: 50, reps: 8, sets: 3 },
  { id: 'db-bench', name: 'Dumbbell Bench Press', muscle: 'Chest', equipment: 'Dumbbell', kg: 25, reps: 10, sets: 3 },
  { id: 'incline-db-press', name: 'Incline Dumbbell Press', muscle: 'Chest', equipment: 'Dumbbell', kg: 22.5, reps: 10, sets: 3 },
  { id: 'db-fly', name: 'Dumbbell Fly', muscle: 'Chest', equipment: 'Dumbbell', kg: 12.5, reps: 12, sets: 3 },
  { id: 'cable-crossover', name: 'Cable Crossover', muscle: 'Chest', equipment: 'Cable', kg: 15, reps: 12, sets: 3 },
  { id: 'dips', name: 'Chest Dips', muscle: 'Chest', equipment: 'Bodyweight', kg: 0, reps: 10, sets: 3 },
  { id: 'push-up', name: 'Push-Up', muscle: 'Chest', equipment: 'Bodyweight', kg: 0, reps: 15, sets: 3 },

  { id: 'deadlift', name: 'Barbell Deadlift', muscle: 'Back', equipment: 'Barbell', kg: 100, reps: 5, sets: 3 },
  { id: 'lat-pulldown', name: 'Lat Pulldown', muscle: 'Back', equipment: 'Cable', kg: 50, reps: 10, sets: 3 },
  { id: 'pull-up', name: 'Pull-Up', muscle: 'Back', equipment: 'Bodyweight', kg: 0, reps: 8, sets: 3 },
  { id: 'barbell-row', name: 'Bent-Over Barbell Row', muscle: 'Back', equipment: 'Barbell', kg: 60, reps: 8, sets: 3 },
  { id: 'cable-row', name: 'Seated Cable Row', muscle: 'Back', equipment: 'Cable', kg: 50, reps: 10, sets: 3 },
  { id: 'chest-supported-row', name: 'Chest-Supported Row', muscle: 'Back', equipment: 'Dumbbell', kg: 22.5, reps: 10, sets: 3 },
  { id: 't-bar-row', name: 'T-Bar Row', muscle: 'Back', equipment: 'Barbell', kg: 40, reps: 10, sets: 3 },
  { id: 'shrug', name: 'Dumbbell Shrug', muscle: 'Back', equipment: 'Dumbbell', kg: 30, reps: 12, sets: 3 },

  { id: 'ohp', name: 'Overhead Press', muscle: 'Shoulders', equipment: 'Barbell', kg: 40, reps: 8, sets: 3 },
  { id: 'seated-db-press', name: 'Seated Dumbbell Press', muscle: 'Shoulders', equipment: 'Dumbbell', kg: 20, reps: 10, sets: 3 },
  { id: 'lateral-raise', name: 'Dumbbell Lateral Raise', muscle: 'Shoulders', equipment: 'Dumbbell', kg: 8, reps: 15, sets: 3 },
  { id: 'cable-lateral', name: 'Cable Lateral Raise', muscle: 'Shoulders', equipment: 'Cable', kg: 7.5, reps: 15, sets: 3 },
  { id: 'face-pull', name: 'Face Pull', muscle: 'Shoulders', equipment: 'Cable', kg: 20, reps: 15, sets: 3 },
  { id: 'rear-delt-fly', name: 'Cable Rear Delt Fly', muscle: 'Shoulders', equipment: 'Cable', kg: 10, reps: 15, sets: 3 },

  { id: 'barbell-curl', name: 'Barbell Curl', muscle: 'Arms', equipment: 'Barbell', kg: 25, reps: 10, sets: 3 },
  { id: 'db-curl', name: 'Dumbbell Curl', muscle: 'Arms', equipment: 'Dumbbell', kg: 12.5, reps: 12, sets: 3 },
  { id: 'hammer-curl', name: 'Hammer Curl', muscle: 'Arms', equipment: 'Dumbbell', kg: 12.5, reps: 12, sets: 3 },
  { id: 'pushdown', name: 'Triceps Rope Pushdown', muscle: 'Arms', equipment: 'Cable', kg: 20, reps: 12, sets: 3 },
  { id: 'skullcrusher', name: 'EZ-Bar Skullcrusher', muscle: 'Arms', equipment: 'EZ bar', kg: 25, reps: 10, sets: 3 },
  { id: 'overhead-ext', name: 'Overhead Cable Extension', muscle: 'Arms', equipment: 'Cable', kg: 15, reps: 12, sets: 3 },

  { id: 'squat', name: 'Barbell Back Squat', muscle: 'Legs', equipment: 'Barbell', kg: 80, reps: 6, sets: 3 },
  { id: 'leg-press', name: 'Leg Press', muscle: 'Legs', equipment: 'Machine', kg: 120, reps: 10, sets: 3 },
  { id: 'rdl', name: 'Romanian Deadlift', muscle: 'Legs', equipment: 'Barbell', kg: 70, reps: 8, sets: 3 },
  { id: 'goblet-squat', name: 'Goblet Squat', muscle: 'Legs', equipment: 'Dumbbell', kg: 20, reps: 10, sets: 3 },
  { id: 'split-squat', name: 'Dumbbell Split Squat', muscle: 'Legs', equipment: 'Dumbbell', kg: 12.5, reps: 10, sets: 3 },
  { id: 'lunge', name: 'Dumbbell Lunge', muscle: 'Legs', equipment: 'Dumbbell', kg: 15, reps: 10, sets: 3 },
  { id: 'leg-curl', name: 'Lying Leg Curl', muscle: 'Legs', equipment: 'Machine', kg: 35, reps: 12, sets: 3 },
  { id: 'leg-extension', name: 'Leg Extension', muscle: 'Legs', equipment: 'Machine', kg: 40, reps: 12, sets: 3 },
  { id: 'hip-thrust', name: 'Barbell Hip Thrust', muscle: 'Legs', equipment: 'Barbell', kg: 80, reps: 10, sets: 3 },
  { id: 'calf-raise', name: 'Standing Calf Raise', muscle: 'Legs', equipment: 'Machine', kg: 50, reps: 15, sets: 3 },

  { id: 'plank', name: 'Plank (seconds)', muscle: 'Core', equipment: 'Bodyweight', kg: 0, reps: 45, sets: 3 },
  { id: 'hanging-leg-raise', name: 'Hanging Leg Raise', muscle: 'Core', equipment: 'Bodyweight', kg: 0, reps: 12, sets: 3 },
  { id: 'cable-crunch', name: 'Cable Crunch', muscle: 'Core', equipment: 'Cable', kg: 30, reps: 15, sets: 3 },
  { id: 'ab-roller', name: 'Ab Wheel Rollout', muscle: 'Core', equipment: 'Ab wheel', kg: 0, reps: 10, sets: 3 },

  { id: 'sled-push', name: 'Sled Push (20 m)', muscle: 'Conditioning', equipment: 'Sled', kg: 60, reps: 4, sets: 4 },
  { id: 'kb-swing', name: 'Kettlebell Swing', muscle: 'Conditioning', equipment: 'Kettlebell', kg: 16, reps: 15, sets: 3 },
];

const LIB_BY_ID: Record<string, LibraryExercise> = Object.fromEntries(LIBRARY.map((e) => [e.id, e]));

// When signed in, only exercises the backend can store are offered in search.
let savableIds: Set<string> | null = null;
export const isOfferedInSearch = (e: LibraryExercise) => !savableIds || savableIds.has(e.id) || !!e.fromCatalog;

export function registerExercises(extra: LibraryExercise[], appIdsWithBackendMatch: string[]) {
  for (const e of extra) {
    if (LIB_BY_ID[e.id]) continue;
    LIBRARY.push(e);
    LIB_BY_ID[e.id] = e;
  }
  savableIds = new Set(appIdsWithBackendMatch);
}
export const getExercise = (id: string): LibraryExercise =>
  LIB_BY_ID[id] ?? { id, name: id, muscle: 'Core', equipment: '', kg: 0, reps: 10, sets: 3 };

// ---------- Workout plans ----------

export type PlanSet = { id: string; type: SetType; kg: string; reps: string };
export type PlanExercise = { id: string; exId: string; sets: PlanSet[]; notes?: string };
// autoRest: start the rest timer automatically after every finished set (off by default).
export type Workout = { id: string; name: string; focus: string[]; exercises: PlanExercise[]; autoRest?: boolean };

// A set during a live workout.
// duration = seconds from tapping Start to Done (only when the set timer was used).
// planId: the plan set / exercise it came from, so edits made mid-workout can be merged in.
export type LiveSet = PlanSet & { done: boolean; previous: string; duration?: number; planId?: string };
export type LiveExercise = { id: string; exId: string; sets: LiveSet[]; planId?: string };

// What was lifted last time, per exercise (shown as "Previous" in a live workout).
export type History = Record<string, { type: SetType; kg: string; reps: string }[]>;

let counter = 0;
// Rest between sets is one shared setting (App.tsx), not per exercise.
export const DEFAULT_REST = 90;

// "1:30", "2:00", "0:45"
export const formatClock = (secs: number) => {
  const s = Math.max(0, Math.round(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const uid = () => `${Date.now().toString(36)}-${(counter++).toString(36)}`;

// Warm-up weight: half the working weight, rounded down to 2.5 kg.
export const warmupKg = (kg: number) => Math.max(0, Math.floor(kg / 2 / 2.5) * 2.5);

export const formatKg = (kg: number) => (Number.isInteger(kg) ? String(kg) : kg.toFixed(1).replace(/\.0$/, ''));

export function makeSets(opts: { kg: number; reps: number; sets: number; warmups: number; type?: SetType }): PlanSet[] {
  const warm: PlanSet[] = Array.from({ length: opts.warmups }, () => ({
    id: uid(),
    type: 'warmup',
    kg: formatKg(warmupKg(opts.kg)),
    reps: '10',
  }));
  const work: PlanSet[] = Array.from({ length: opts.sets }, () => ({
    id: uid(),
    type: opts.type ?? 'normal',
    kg: formatKg(opts.kg),
    reps: String(opts.reps),
  }));
  return [...warm, ...work];
}

// Shorthand for the seed below: [kg, reps] pairs, "w" marks a warm-up.
type SeedSet = [number, number] | [number, number, 'w' | 'd'];
const plan = (exId: string, sets: SeedSet[]): PlanExercise => ({
  id: uid(),
  exId,
  sets: sets.map(([kg, reps, t]) => ({
    id: uid(),
    type: t === 'w' ? 'warmup' : t === 'd' ? 'drop' : 'normal',
    kg: formatKg(kg),
    reps: String(reps),
  })),
});

export const seedWorkouts: Workout[] = [
  {
    id: 'push',
    name: 'Push Day',
    focus: ['Chest', 'Shoulders', 'Triceps'],
    exercises: [
      plan('bench', [[40, 10, 'w'], [80, 9], [80, 8], [75, 10]]),
      plan('incline-db-press', [[30, 11], [30, 10], [28, 12]]),
      plan('ohp', [[50, 9], [50, 8], [45, 10]]),
      plan('cable-lateral', [[10, 15], [10, 14], [7.5, 15, 'd']]),
    ],
  },
  {
    id: 'pull',
    name: 'Pull Day',
    focus: ['Back', 'Rear Delts', 'Biceps'],
    exercises: [
      plan('lat-pulldown', [[30, 12, 'w'], [60, 10], [60, 9], [55, 10]]),
      plan('barbell-row', [[70, 8], [70, 8], [65, 10]]),
      plan('face-pull', [[20, 15], [20, 14], [20, 12]]),
      plan('barbell-curl', [[30, 12], [30, 10], [20, 12, 'd']]),
    ],
  },
  {
    id: 'legs',
    name: 'Leg Day',
    focus: ['Quads', 'Hamstrings', 'Calves'],
    exercises: [
      plan('squat', [[50, 8, 'w'], [100, 8], [100, 7], [95, 8]]),
      plan('rdl', [[80, 10], [80, 9], [80, 8]]),
      plan('calf-raise', [[60, 15], [60, 14], [60, 12]]),
    ],
  },
  {
    id: 'posterior',
    name: 'Back & Posterior',
    focus: ['Deadlift', 'Upper Back', 'Core'],
    exercises: [
      plan('deadlift', [[60, 5, 'w'], [100, 3, 'w'], [140, 5], [140, 5], [130, 6]]),
      plan('chest-supported-row', [[25, 12], [25, 11], [25, 10]]),
      plan('hanging-leg-raise', [[0, 12], [0, 12], [0, 10]]),
    ],
  },
  {
    id: 'cardio',
    name: 'Cardio & Conditioning',
    focus: ['Sled', 'Kettlebell', 'Core'],
    exercises: [
      plan('sled-push', [[80, 4], [80, 4], [80, 4], [80, 4]]),
      plan('kb-swing', [[16, 15], [16, 15], [16, 15]]),
      plan('plank', [[0, 45], [0, 45], [0, 45]]),
    ],
  },
];

// Seed "last time" from the plans, so Previous has numbers on day one.
export const seedHistory: History = Object.fromEntries(
  seedWorkouts.flatMap((w) => w.exercises.map((e) => [e.exId, e.sets.map(({ type, kg, reps }) => ({ type, kg, reps }))])),
);

// ---------- Helpers ----------

export const countSets = (w: Workout) => w.exercises.reduce((n, e) => n + e.sets.length, 0);
export const countWorkingSets = (w: Workout) =>
  w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.type !== 'warmup').length, 0);
// Rough guide: ~2.5 min per set, rounded to 5 min.
export const estimateMinutes = (w: Workout) => Math.max(5, Math.round((countSets(w) * 2.5) / 5) * 5);

// New set of a given type, based on the exercise's existing sets.
export function newSet(sets: PlanSet[], type: SetType, exId: string): { set: PlanSet; index: number } {
  const working = sets.filter((s) => s.type !== 'warmup');
  const lastWorking = working[working.length - 1];
  const parsedKg = parseFloat(lastWorking?.kg ?? '');
  const baseKg = Number.isFinite(parsedKg) ? parsedKg : getExercise(exId).kg;
  const baseReps = lastWorking?.reps ?? String(getExercise(exId).reps);
  if (type === 'warmup') {
    // Warm-ups go after any existing warm-ups, before the working sets.
    const index = sets.filter((s) => s.type === 'warmup').length;
    return { set: { id: uid(), type, kg: formatKg(warmupKg(baseKg)), reps: '10' }, index };
  }
  return { set: { id: uid(), type, kg: formatKg(baseKg), reps: baseReps }, index: sets.length };
}

// Turns a plan into a live session, with last time's numbers as "Previous".
export function startSession(w: Workout, history: History): LiveExercise[] {
  return w.exercises.map((e) => {
    // Match by type and order: the 2nd warm-up gets last time's 2nd warm-up, and so on.
    const past = history[e.exId] ?? [];
    const seen: Record<SetType, number> = { warmup: 0, normal: 0, drop: 0 };
    return {
      id: uid(),
      planId: e.id,
      exId: e.exId,
      sets: e.sets.map((s) => {
        const prev = past.filter((p) => p.type === s.type)[seen[s.type]++];
        return { ...s, kg: prev?.kg ?? s.kg, reps: prev?.reps ?? s.reps, id: uid(), planId: s.id, done: false, previous: prev ? `${prev.kg}kg × ${prev.reps}` : '—' };
      }),
    };
  });
}

// The plan was edited during a live workout ("Edit workout"): follow the new plan's exercises, sets and order,
// but keep what was already logged. Finished sets keep their numbers; an unfinished set takes the plan's
// kg / reps only if they were changed in the plan (so numbers tweaked during the workout aren't lost).
// Merge plan edits ("Edit plan" during a workout) into the running session. Exercises and sets are matched to the
// plan by planId, so reordering, adding and editing keep what was already logged. `archive` remembers exercises and
// sets that were removed, so undoing a removal brings their progress back. Logged exercises that aren't linked to
// the plan (no planId) are kept at the end instead of being dropped.
export type SessionArchive = { exercises: Map<string, LiveExercise>; sets: Map<string, LiveSet> };
export const newArchive = (): SessionArchive => ({ exercises: new Map(), sets: new Map() });

export function syncSession(live: LiveExercise[], before: Workout, after: Workout, history: History, archive: SessionArchive = newArchive()): LiveExercise[] {
  for (const e of live) {
    if (e.planId) archive.exercises.set(e.planId, e);
    for (const s of e.sets) if (s.planId) archive.sets.set(s.planId, s);
  }
  const fresh = startSession(after, history);
  const oldPlan = new Map(before.exercises.flatMap((e) => e.sets.map((s) => [s.id, s] as const)));
  const merged = fresh.map((fe) => {
    const old = live.find((e) => e.planId === fe.planId) ?? archive.exercises.get(fe.planId!);
    if (!old) return fe;
    return {
      ...old,
      exId: fe.exId,
      sets: fe.sets.map((fs) => {
        const os = old.sets.find((s) => s.planId === fs.planId) ?? archive.sets.get(fs.planId!);
        if (!os) return fs;
        if (os.done) return { ...os, type: fs.type };
        const was = oldPlan.get(fs.planId!);
        return {
          ...os,
          type: fs.type,
          kg: was && was.kg !== fs.kg ? fs.kg : os.kg,
          reps: was && was.reps !== fs.reps ? fs.reps : os.reps,
        };
      }),
    };
  });
  return [...merged, ...live.filter((e) => !e.planId)];
}

// A workout resumed from its saved draft has no link to the plan. Match exercises to the plan in order (same
// exercise, first unused) and sets by position, so later plan edits keep the logged sets.
export function linkToPlan(exercises: LiveExercise[], plan: Workout): LiveExercise[] {
  const used = new Set<string>();
  return exercises.map((e) => {
    if (e.planId) return e;
    const pe = plan.exercises.find((p) => p.exId === e.exId && !used.has(p.id));
    if (!pe) return e;
    used.add(pe.id);
    return { ...e, planId: pe.id, sets: e.sets.map((s, i) => (pe.sets[i] && !s.planId ? { ...s, planId: pe.sets[i].id } : s)) };
  });
}

// Completed sets per plan exercise in a live session (planId → completed plan set ids), for "Edit plan" warnings.
export function liveProgress(exercises: LiveExercise[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const e of exercises) {
    if (!e.planId) continue;
    const done = new Set(e.sets.filter((s) => s.done && s.planId).map((s) => s.planId!));
    if (done.size) out.set(e.planId, done);
  }
  return out;
}

// ---------- Workout summary (shown after Finish and on the share card) ----------

export type SessionSummary = {
  name: string;
  date: string; // e.g. "Sat, 28 Nov"
  duration: string; // "12:34"
  minutes: number;
  exercises: number; // exercises with at least one completed set
  sets: number; // completed sets (all types)
  volume: number; // kg × reps of completed working sets
  deltaPct: number | null; // volume vs last time for the same exercises
  top: { name: string; kg: string; reps: string; isPR: boolean } | null;
};

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const setVolume = (s: { type: SetType; kg: string; reps: string }) =>
  s.type === 'warmup' ? 0 : (parseFloat(s.kg) || 0) * (parseInt(s.reps, 10) || 0);

export function buildSummary(name: string, logged: LiveExercise[], history: History, seconds: number, now = new Date()): SessionSummary {
  const done = logged.map((e) => ({ exId: e.exId, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length > 0);
  const volume = Math.round(done.reduce((v, e) => v + e.sets.reduce((a, s) => a + setVolume(s), 0), 0));
  const prevVolume = done.reduce((v, e) => v + (history[e.exId] ?? []).reduce((a, s) => a + setVolume(s), 0), 0);

  // Top set = heaviest completed working set (more reps breaks a tie). PR = heavier than anything in history.
  let top: SessionSummary['top'] = null;
  let bestKg = -1;
  let bestReps = -1;
  for (const e of done) {
    for (const s of e.sets) {
      if (s.type === 'warmup') continue;
      const kg = parseFloat(s.kg) || 0;
      const reps = parseInt(s.reps, 10) || 0;
      if (kg > bestKg || (kg === bestKg && reps > bestReps)) {
        bestKg = kg;
        bestReps = reps;
        const prevMax = Math.max(0, ...(history[e.exId] ?? []).filter((h) => h.type !== 'warmup').map((h) => parseFloat(h.kg) || 0));
        top = { name: getExercise(e.exId).name, kg: s.kg, reps: s.reps, isPR: kg > prevMax };
      }
    }
  }

  const m = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return {
    name,
    date: `${SHORT_DAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`,
    duration: `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`,
    minutes: Math.max(1, Math.round(seconds / 60)),
    exercises: done.length,
    sets: done.reduce((n, e) => n + e.sets.length, 0),
    volume,
    deltaPct: prevVolume > 0 ? Math.round(((volume - prevVolume) / prevVolume) * 100) : null,
    top,
  };
}

// Badge label: warm-up = W, drop = D, normal sets are numbered 1, 2, 3 (skipping the others).
export function setLabels(sets: { type: SetType }[]): string[] {
  let n = 0;
  return sets.map((s) => (s.type === 'warmup' ? 'W' : s.type === 'drop' ? 'D' : String(++n)));
}

// Keeps only digits and a single decimal point.
export const cleanNumber = (v: string) => {
  const digits = v.replace(',', '.').replace(/[^0-9.]/g, '');
  const [whole, ...rest] = digits.split('.');
  return rest.length ? `${whole}.${rest.join('')}` : whole;
};

// ---------- Streak stats ----------

// Totals before today. Today's log is added on top in App.tsx.
export const baseStats = {
  workoutDays: 43,
  restDays: 38,
  skipped: 8,
  since: '3 Sept 2026',
  weeklyGoal: 5,
};

// Status of earlier days this week, Mon → Sun. Today and later days are ignored.
export const seedWeek: DayStatus[] = ['workout', 'workout', 'rest', 'workout', 'rest', 'none', 'none'];

export const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];

// Today's position in a Monday-first week, each day's date number, and labels.
export function currentWeek(now = new Date()) {
  const todayIndex = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIndex);
  const dates = Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
  const sunday = dates[6];
  const label =
    monday.getMonth() === sunday.getMonth()
      ? `${monday.getDate()} – ${sunday.getDate()} ${MONTHS[sunday.getMonth()]}`
      : `${monday.getDate()} ${MONTHS[monday.getMonth()]} – ${sunday.getDate()} ${MONTHS[sunday.getMonth()]}`;
  const todayLabel = `${DAY_NAMES[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`;
  return { todayIndex, label, todayLabel, dates: dates.map((d) => d.getDate()) };
}
