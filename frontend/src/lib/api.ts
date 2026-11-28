// All calls to the Supabase backend live here. Only endpoints documented in backend/README.md are used.
// Anything the app needs that the backend doesn't offer yet is listed in /BACKEND_NEEDS.md.
import type { User } from '@supabase/supabase-js';
import { DayStatus, formatKg, getExercise, LiveExercise, PlanExercise, uid, Workout } from '../data';
import { Profile, Session } from '../journal';
import { CatalogRow, fromBackendId, registerCatalog, toBackendId } from './catalog';
import { supabase } from './supabase';

const db = () => {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
};

const fail = (error: { message: string } | null, what: string) => {
  if (error) throw new Error(`${what}: ${error.message}`);
};

// ---------- Auth ----------

export async function signUp(email: string, password: string) {
  const { data, error } = await db().auth.signUp({ email, password });
  fail(error, 'Sign up failed');
  // With email confirmation on, there is no session until the link is clicked.
  return { needsConfirmation: !data.session };
}

export async function signIn(email: string, password: string) {
  const { error } = await db().auth.signInWithPassword({ email, password });
  fail(error, 'Sign in failed');
}

export async function signOut() {
  await db().auth.signOut();
}

export async function sendPasswordReset(email: string) {
  const { error } = await db().auth.resetPasswordForEmail(email);
  fail(error, 'Could not send the reset email');
}

// ---------- Profile (stored in the Auth user's metadata until the backend exposes a profile table) ----------

export type ProfileMeta = {
  onboarding_completed?: boolean;
  display_name?: string;
  gender?: Profile['gender'];
  age_years?: number;
  height_cm?: number;
  weight_kg?: number;
  goal?: string;
  experience?: string;
  weekly_goal?: number;
};

export function profileFromUser(user: User): Profile & { goal?: string; experience?: string; weeklyGoal: number } {
  const m = (user.user_metadata ?? {}) as ProfileMeta;
  const name = m.display_name || user.email?.split('@')[0] || 'Athlete';
  return {
    name,
    handle: (user.email?.split('@')[0] ?? 'athlete').toLowerCase(),
    tagline: m.goal ?? 'Building the habit',
    weight: m.weight_kg ?? 70,
    height: m.height_cm ?? 170,
    gender: m.gender ?? 'Other',
    age: m.age_years ?? 25,
    visibility: 'Private',
    goal: m.goal,
    experience: m.experience,
    weeklyGoal: m.weekly_goal ?? 4,
  };
}

export async function saveProfileMeta(meta: ProfileMeta) {
  const { error } = await db().auth.updateUser({ data: meta });
  fail(error, 'Could not save your profile');
}

// ---------- Exercise catalog ----------

export async function loadCatalog() {
  const { data, error } = await db().from('exercises').select('id, name, equipment, muscle_groups').eq('is_active', true);
  fail(error, 'Could not load exercises');
  registerCatalog((data ?? []) as CatalogRow[]);
}

// ---------- Routines (the app's "workouts") ----------

type RoutineRow = {
  id: string;
  name: string;
  position: number;
  routine_exercises: {
    id: string;
    exercise_id: string;
    position: number;
    routine_sets: { position: number; target_reps: number; target_weight_kg: number | null }[];
  }[];
};

const focusOf = (exercises: PlanExercise[]) => {
  const muscles: string[] = [];
  for (const e of exercises) {
    const m = getExercise(e.exId).muscle;
    if (!muscles.includes(m)) muscles.push(m);
  }
  return muscles.slice(0, 3);
};

export async function fetchRoutines(): Promise<Workout[]> {
  const { data, error } = await db()
    .from('routines')
    .select('id, name, position, routine_exercises(id, exercise_id, position, routine_sets(position, target_reps, target_weight_kg))')
    .order('position');
  fail(error, 'Could not load your workouts');
  return ((data ?? []) as RoutineRow[]).map((r) => {
    const exercises: PlanExercise[] = [...r.routine_exercises]
      .sort((a, b) => a.position - b.position)
      .map((re) => ({
        id: re.id,
        exId: fromBackendId(re.exercise_id),
        sets: [...re.routine_sets]
          .sort((a, b) => a.position - b.position)
          .map((s) => ({ id: uid(), type: 'normal' as const, kg: formatKg(Number(s.target_weight_kg ?? 0)), reps: String(s.target_reps) })),
      }));
    return { id: r.id, name: r.name, focus: focusOf(exercises), exercises };
  });
}

// Replaces a routine's exercises and planned sets with the app's current plan.
async function writePlan(routineId: string, w: Workout) {
  const client = db();
  const del = await client.from('routine_exercises').delete().eq('routine_id', routineId);
  fail(del.error, 'Could not update the workout');
  const exercises = w.exercises.filter((e) => e.sets.length > 0);
  if (!exercises.length) return;
  const ins = await client
    .from('routine_exercises')
    .insert(exercises.map((e, i) => ({ routine_id: routineId, exercise_id: toBackendId(e.exId), position: i + 1 })))
    .select('id, position');
  fail(ins.error, 'Could not save the exercises');
  const idByPos = new Map((ins.data ?? []).map((r: { id: string; position: number }) => [r.position, r.id]));
  const sets = exercises.flatMap((e, i) =>
    e.sets.map((s, j) => {
      const kg = parseFloat(s.kg) || 0;
      return {
        routine_exercise_id: idByPos.get(i + 1),
        position: j + 1,
        target_reps: Math.max(1, parseInt(s.reps, 10) || getExercise(e.exId).reps),
        target_weight_kg: kg > 0 ? kg : null,
      };
    }),
  );
  const setIns = await client.from('routine_sets').insert(sets);
  fail(setIns.error, 'Could not save the sets');
}

export async function createRoutine(w: Workout, position: number): Promise<string> {
  const { data, error } = await db().from('routines').insert({ name: w.name || 'New Workout', position }).select('id').single();
  fail(error, 'Could not create the workout');
  const id = (data as { id: string }).id;
  await writePlan(id, w);
  return id;
}

export async function saveRoutine(w: Workout) {
  const { error } = await db().from('routines').update({ name: w.name.trim() || 'Workout' }).eq('id', w.id);
  fail(error, 'Could not rename the workout');
  await writePlan(w.id, w);
}

export async function deleteRoutine(id: string) {
  const { error } = await db().from('routines').delete().eq('id', id);
  fail(error, 'Could not delete the workout');
}

// ---------- Logging a finished workout ----------

// The backend creates a draft from the routine (start_workout); we replace the draft's sets with what was
// actually done, then call finish_workout. If anything fails, the draft is discarded.
export async function logWorkout(routineId: string, logged: LiveExercise[], localDate: string) {
  const client = db();
  const { data: sessionId, error } = await client.rpc('start_workout', { target_routine_id: routineId, workout_local_date: localDate });
  fail(error, 'Could not start the workout');
  try {
    const del = await client.from('workout_session_exercises').delete().eq('session_id', sessionId);
    fail(del.error, 'Could not prepare the workout');
    const done = logged
      .map((e) => ({ exId: e.exId, sets: e.sets.filter((s) => s.done && (parseInt(s.reps, 10) || 0) > 0) }))
      .filter((e) => e.sets.length > 0);
    const ins = await client
      .from('workout_session_exercises')
      .insert(done.map((e, i) => ({ session_id: sessionId, exercise_id: toBackendId(e.exId), position: i + 1 })))
      .select('id, position');
    fail(ins.error, 'Could not save the exercises');
    const idByPos = new Map((ins.data ?? []).map((r: { id: string; position: number }) => [r.position, r.id]));
    const sets = done.flatMap((e, i) =>
      e.sets.map((s, j) => {
        const kg = parseFloat(s.kg) || 0;
        return { session_exercise_id: idByPos.get(i + 1), position: j + 1, reps: parseInt(s.reps, 10), weight_kg: kg > 0 ? kg : null, is_completed: true };
      }),
    );
    const setIns = await client.from('workout_sets').insert(sets);
    fail(setIns.error, 'Could not save the sets');
    const fin = await client.rpc('finish_workout', { target_session_id: sessionId });
    fail(fin.error, 'Could not finish the workout');
  } catch (e) {
    await client.from('workout_sessions').delete().eq('id', sessionId).is('finished_at', null);
    throw e;
  }
}

// ---------- History ----------

type SessionRow = {
  id: string;
  workout_name: string;
  routine_id: string | null;
  started_at: string;
  finished_at: string;
  local_date: string;
  workout_session_exercises: { exercise_id: string; position: number; workout_sets: { position: number; reps: number; weight_kg: number | null }[] }[];
};

export async function fetchHistory(profile: Profile, limit = 200): Promise<Session[]> {
  const { data, error } = await db()
    .from('workout_sessions')
    .select('id, workout_name, routine_id, started_at, finished_at, local_date, workout_session_exercises(exercise_id, position, workout_sets(position, reps, weight_kg))')
    .not('finished_at', 'is', null)
    .order('local_date', { ascending: false })
    .order('finished_at', { ascending: false })
    .range(0, limit - 1);
  fail(error, 'Could not load your history');
  return ((data ?? []) as SessionRow[]).map((s) => ({
    id: s.id,
    date: s.local_date,
    workoutId: s.routine_id ?? '',
    name: s.workout_name,
    minutes: Math.max(1, Math.round((new Date(s.finished_at).getTime() - new Date(s.started_at).getTime()) / 60000)),
    bodyweight: profile.weight,
    height: profile.height,
    exercises: [...s.workout_session_exercises]
      .sort((a, b) => a.position - b.position)
      .map((e) => ({
        exId: fromBackendId(e.exercise_id),
        sets: [...e.workout_sets]
          .sort((a, b) => a.position - b.position)
          .map((x) => ({ kg: Number(x.weight_kg ?? 0), reps: x.reps, type: 'normal' as const })),
      })),
  }));
}

// ---------- Calendar, streak stats and rest days ----------

export type CalendarDay = { local_date: string; workout_count: number; is_rest_day: boolean; day_status: 'trained' | 'rest' | 'scheduled' | 'skipped' | 'none' };

export async function fetchCalendar(start: string, end: string, today: string): Promise<CalendarDay[]> {
  const { data, error } = await db().rpc('get_workout_calendar', { range_start: start, range_end: end, today_local_date: today });
  fail(error, 'Could not load your calendar');
  return (data ?? []) as CalendarDay[];
}

export const dayStatusOf = (d: CalendarDay | undefined): DayStatus =>
  !d ? 'none' : d.day_status === 'trained' ? 'workout' : d.day_status === 'rest' ? 'rest' : d.day_status === 'skipped' ? 'skipped' : 'none';

export async function markRestDay(localDate: string) {
  const { error } = await db().from('rest_days').insert({ local_date: localDate });
  fail(error, 'Could not log the rest day');
}

export async function unmarkRestDay(localDate: string) {
  const { error } = await db().from('rest_days').delete().eq('local_date', localDate);
  fail(error, 'Could not undo the rest day');
}
