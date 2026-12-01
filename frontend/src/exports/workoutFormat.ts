import { strToU8 } from 'fflate';
import { LIBRARY, SetType, Workout } from '../data';
import { fromBackendId, toBackendId } from '../lib/catalog';

export type PortableWorkout = { name: string; focus: string[]; autoRest: boolean; exercises: { exerciseId: string; notes?: string; sets: { type: SetType; kg: number; reps: number }[] }[] };
export type WorkoutFile = { version: 1; workouts: PortableWorkout[] };
export const JSON_EXAMPLE = JSON.stringify({ version: 1, workouts: [{ name: 'Chest Day', focus: ['Chest'], autoRest: true, exercises: [{ exerciseId: 'barbell-bench-press', sets: [{ type: 'normal', kg: 40, reps: 8 }] }] }] }, null, 2);
export const IMPORT_LIMIT_BYTES = 2 * 1024 * 1024;
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const fail = (reason: string): never => { throw new Error(`JSON format is not correct. ${reason}`); };
const text = (value: unknown, max: number) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;

export function exportWorkoutData(workouts: Workout[]): WorkoutFile {
  return { version: 1, workouts: workouts.map((workout) => ({ name: workout.name, focus: [...workout.focus], autoRest: !!workout.autoRest, exercises: workout.exercises.map((exercise) => ({ exerciseId: toBackendId(exercise.exId), ...(exercise.notes ? { notes: exercise.notes } : {}), sets: exercise.sets.map((set) => ({ type: set.type, kg: Number(set.kg), reps: Number(set.reps) })) })) })) };
}

export function parseWorkoutFile(source: string): WorkoutFile {
  if (source.length > IMPORT_LIMIT_BYTES || strToU8(source).length > IMPORT_LIMIT_BYTES) return fail('File must be smaller than 2 MB.');
  let value: unknown;
  try { value = JSON.parse(source.replace(/^\uFEFF/, '')); } catch { return fail('Use valid JSON with double-quoted keys and no trailing commas.'); }
  if (!record(value) || value.version !== 1 || !Array.isArray(value.workouts) || value.workouts.length < 1 || value.workouts.length > 100) return fail('Expected version: 1 and a workouts array containing 1–100 workout plans.');
  let totalSets = 0;
  const workouts = value.workouts.map((workout, wi): PortableWorkout => {
    const path = `Workout ${wi + 1}`;
    if (!record(workout) || !text(workout.name, 120)) return fail(`${path}: name must be 1–120 characters.`);
    if (workout.focus !== undefined && (!Array.isArray(workout.focus) || workout.focus.length > 12 || !workout.focus.every((x) => text(x, 60)))) return fail(`${path}: focus must be an array of short names.`);
    if (workout.autoRest !== undefined && typeof workout.autoRest !== 'boolean') return fail(`${path}: autoRest must be true or false.`);
    if (!Array.isArray(workout.exercises) || workout.exercises.length > 100) return fail(`${path}: exercises must be an array of up to 100 exercises.`);
    const seen = new Set<string>();
    const exercises = workout.exercises.map((exercise, ei): PortableWorkout['exercises'][number] => {
      const label = `${path}, exercise ${ei + 1}`;
      if (!record(exercise) || !text(exercise.exerciseId, 160)) return fail(`${label}: exerciseId is required.`);
      const exerciseId = toBackendId(fromBackendId(exercise.exerciseId as string));
      if (!LIBRARY.some((entry) => entry.id === fromBackendId(exerciseId))) return fail(`${label}: unknown exerciseId "${exerciseId}". Use IDs from a JSON export of this app.`);
      if (seen.has(exerciseId)) return fail(`${label}: duplicate exerciseId. Combine its sets into one exercise.`);
      seen.add(exerciseId);
      if (exercise.notes !== undefined && (typeof exercise.notes !== 'string' || exercise.notes.length > 2000)) return fail(`${label}: notes must be text, up to 2,000 characters.`);
      if (!Array.isArray(exercise.sets) || exercise.sets.length < 1 || exercise.sets.length > 100) return fail(`${label}: sets must contain 1–100 sets.`);
      const sets = exercise.sets.map((set, si) => {
        totalSets++;
        if (totalSets > 10000) return fail('A file can contain at most 10,000 sets.');
        if (!record(set) || !['normal', 'warmup', 'drop'].includes(String(set.type)) || typeof set.kg !== 'number' || !Number.isFinite(set.kg) || set.kg < 0 || set.kg > 2000 || typeof set.reps !== 'number' || !Number.isInteger(set.reps) || set.reps < 1 || set.reps > 1000) return fail(`${label}, set ${si + 1}: use type normal/warmup/drop, kg between 0 and 2000, and integer reps from 1 to 1000.`);
        return { type: set.type as SetType, kg: set.kg, reps: set.reps };
      });
      return { exerciseId, ...(typeof exercise.notes === 'string' ? { notes: exercise.notes } : {}), sets };
    });
    return { name: (workout.name as string).trim(), focus: (workout.focus as string[] | undefined) ?? [], autoRest: (workout.autoRest as boolean | undefined) ?? false, exercises };
  });
  return { version: 1, workouts };
}

export function materializeWorkouts(file: WorkoutFile, createId: () => string): Workout[] {
  return file.workouts.map((workout) => ({ ...workout, id: createId(), exercises: workout.exercises.map((exercise) => ({ id: createId(), exId: fromBackendId(exercise.exerciseId), notes: exercise.notes, sets: exercise.sets.map((set) => ({ ...set, id: createId(), kg: String(set.kg), reps: String(set.reps) })) })) }));
}
