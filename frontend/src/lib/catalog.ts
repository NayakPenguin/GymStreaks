// Bridges the app's exercise library (with photos) and the backend's exercise catalog.
// The app keeps its own short IDs for exercises it has photos for; everything else uses the backend's catalog ID.
import { formatKg, getExercise, LibraryExercise, Muscle, registerExercises } from '../data';

// App ID → backend catalog ID (backend/supabase/migrations/…_load_required_exercise_catalog.sql).
export const TO_BACKEND: Record<string, string> = {
  bench: 'barbell-bench-press',
  'incline-bench': 'incline-barbell-bench-press',
  'db-bench': 'dumbbell-bench-press',
  'incline-db-press': 'incline-dumbbell-press',
  'db-fly': 'dumbbell-fly',
  'cable-crossover': 'cable-crossover',
  dips: 'parallel-bar-dip',
  'push-up': 'push-up',
  deadlift: 'conventional-deadlift',
  'lat-pulldown': 'lat-pulldown',
  'pull-up': 'pull-up',
  'barbell-row': 'barbell-row',
  'cable-row': 'seated-cable-row',
  'chest-supported-row': 'chest-supported-row',
  't-bar-row': 't-bar-row',
  shrug: 'dumbbell-shrug',
  ohp: 'overhead-press',
  'seated-db-press': 'seated-dumbbell-shoulder-press',
  'lateral-raise': 'dumbbell-lateral-raise',
  'cable-lateral': 'cable-lateral-raise',
  'face-pull': 'face-pull',
  'rear-delt-fly': 'cable-reverse-fly',
  'barbell-curl': 'barbell-curl',
  'db-curl': 'dumbbell-curl',
  'hammer-curl': 'dumbbell-hammer-curl',
  pushdown: 'rope-triceps-pushdown',
  skullcrusher: 'ez-bar-skull-crusher',
  'overhead-ext': 'overhead-cable-triceps-extension',
  squat: 'back-squat',
  'leg-press': 'leg-press',
  rdl: 'romanian-deadlift',
  'goblet-squat': 'dumbbell-goblet-squat',
  'split-squat': 'dumbbell-bulgarian-split-squat',
  lunge: 'dumbbell-walking-lunge',
  'leg-curl': 'lying-leg-curl',
  'leg-extension': 'leg-extension',
  'hip-thrust': 'barbell-hip-thrust',
  'calf-raise': 'standing-calf-raise',
  'hanging-leg-raise': 'hanging-leg-raise',
  'cable-crunch': 'cable-crunch',
  'ab-roller': 'ab-wheel-rollout',
  'kb-swing': 'kettlebell-swing',
  // Not in the backend catalog yet (see BACKEND_NEEDS.md): plank, sled-push
};

const FROM_BACKEND: Record<string, string> = Object.fromEntries(Object.entries(TO_BACKEND).map(([a, b]) => [b, a]));

export const toBackendId = (appId: string) => TO_BACKEND[appId] ?? appId;
export const fromBackendId = (backendId: string) => FROM_BACKEND[backendId] ?? backendId;

// Exercises the app has that the backend can't store yet (e.g. Plank) are not savable.
export const isSavable = (appId: string) => appId in TO_BACKEND || !!getExercise(appId).fromCatalog;

export type CatalogRow = { id: string; name: string; equipment: string; muscle_groups: string[] };

const MUSCLE_ORDER: [Muscle, string[]][] = [
  ['Chest', ['chest']],
  ['Back', ['lats', 'back', 'upper back', 'traps', 'lower back']],
  ['Shoulders', ['shoulders', 'rear delts']],
  ['Arms', ['biceps', 'triceps', 'forearms']],
  ['Legs', ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'hip flexors']],
  ['Core', ['core']],
];

const muscleOf = (groups: string[]): Muscle => {
  for (const [muscle, labels] of MUSCLE_ORDER) if (groups.some((g) => labels.includes(g))) return muscle;
  return 'Conditioning';
};

const DEFAULT_KG: Record<string, number> = { barbell: 40, dumbbell: 12.5, cable: 20, machine: 40, 'smith machine': 40, kettlebell: 16, 'ez bar': 20, 'trap bar': 60, landmine: 20 };
const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

// Adds the backend catalog to the app library: catalog-only exercises become searchable (no photo),
// and app exercises that the backend doesn't have are hidden from search while signed in.
export function registerCatalog(rows: CatalogRow[]) {
  const extra: LibraryExercise[] = rows
    .filter((r) => !(r.id in FROM_BACKEND))
    .map((r) => ({
      id: r.id,
      name: r.name,
      muscle: muscleOf(r.muscle_groups),
      equipment: titleCase(r.equipment),
      kg: Number(formatKg(DEFAULT_KG[r.equipment] ?? 0)),
      reps: 10,
      sets: 3,
      fromCatalog: true,
    }));
  registerExercises(extra, Object.keys(TO_BACKEND));
}
