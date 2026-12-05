// All calls to the Supabase backend live here. Endpoints are documented in backend/README.md.
import type { User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { DayStatus, formatKg, getExercise, History, LiveExercise, PlanExercise, SetType, uid, Workout } from '../data';
import { Gender, Profile, Session } from '../progress';
import { CatalogRow, fromBackendId, registerCatalog, toBackendId } from './catalog';
import { supabase } from './supabase';
import { ageFromDob, HeightUnit, WeightUnit } from './units';
import type { StrengthOverview } from '../strength';

const db = () => {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
};

const fail = (error: { message: string } | null, what: string) => {
  if (error) throw new Error(`${what}: ${error.message}`);
};

// Random v4 UUID (routine and workout IDs are created on the phone so retries can't duplicate them).
export const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

// ---------- Auth ----------

// Thrown for errors the sign-in screens handle with their own flow.
export class AuthFlowError extends Error {
  constructor(
    public kind: 'exists' | 'unconfirmed' | 'cooldown',
    message: string,
    public waitSeconds = 0,
  ) {
    super(message);
  }
}

const cooldownOf = (message: string) => {
  const m = message.match(/after (\d+) seconds?/i);
  return m ? parseInt(m[1], 10) : 0;
};

// Email + password sign-up. Supabase emails a 6-digit code; the account is confirmed with verifySignupCode.
export async function signUp(email: string, password: string) {
  const { data, error } = await db().auth.signUp({ email, password });
  if (error) {
    if (/already registered|already exists/i.test(error.message)) throw new AuthFlowError('exists', error.message);
    const wait = cooldownOf(error.message);
    if (wait) throw new AuthFlowError('cooldown', error.message, wait);
    throw new Error(error.message);
  }
  // With "prevent email enumeration", an existing confirmed email returns a user with no identities and sends nothing.
  if (data.user && (data.user.identities?.length ?? 0) === 0) throw new AuthFlowError('exists', 'User already registered');
  return { signedIn: !!data.session };
}

export async function verifySignupCode(email: string, code: string) {
  const { error } = await db().auth.verifyOtp({ email, token: code, type: 'signup' });
  if (error) throw new Error(error.message);
}

export async function resendSignupCode(email: string) {
  const { error } = await db().auth.resend({ type: 'signup', email });
  if (error) {
    const wait = cooldownOf(error.message);
    if (wait) throw new AuthFlowError('cooldown', error.message, wait);
    throw new Error(error.message);
  }
}

export async function signIn(email: string, password: string) {
  const { error } = await db().auth.signInWithPassword({ email, password });
  if (error) {
    if (/not confirmed/i.test(error.message)) throw new AuthFlowError('unconfirmed', error.message);
    throw new Error(error.message);
  }
}

// Forgot password: Supabase emails a code, which signs the user in so they can set a new password.
export async function sendPasswordResetCode(email: string) {
  const { error } = await db().auth.resetPasswordForEmail(email);
  if (error) {
    const wait = cooldownOf(error.message);
    if (wait) throw new AuthFlowError('cooldown', error.message, wait);
    throw new Error(error.message);
  }
}

export async function verifyResetCode(email: string, code: string) {
  const { error } = await db().auth.verifyOtp({ email, token: code, type: 'recovery' });
  if (error) throw new Error(error.message);
}

export async function updatePassword(password: string) {
  const { error } = await db().auth.updateUser({ password });
  if (error) throw new Error(error.message);
}

// Where Google sends the user back: exp://… in Expo Go, gymstreaks://… in a build, the site on web.
// Supabase refuses redirects to IP addresses, and Expo Go on Wi-Fi uses one (exp://192.168.x.x:8081).
// On iOS the sign-in sheet returns on any exp:// address, so the host is swapped for "localhost".
export const authRedirectUrl = () => {
  if (Platform.OS === 'web') return `${window.location.origin}/`;
  const url = Linking.createURL('auth/callback');
  if (Platform.OS === 'ios') return url.replace(/^exp:\/\/\d{1,3}(\.\d{1,3}){3}/, 'exp://localhost');
  return url;
};

// Sign in with Google through Supabase (PKCE). Returns false if the user closed the browser.
export async function signInWithGoogle(): Promise<boolean> {
  const client = db();
  const redirectTo = authRedirectUrl();
  if (Platform.OS === 'web') {
    const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw new Error(error.message);
    return true; // the page navigates to Google
  }
  const { data, error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
  if (error || !data.url) throw new Error(error?.message ?? 'Could not open Google sign-in');
  // Close any sign-in sheet left over from an earlier attempt; iOS refuses to open a second one.
  try {
    WebBrowser.dismissAuthSession();
  } catch {
    // nothing was open
  }
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  console.log('[google] result', result.type);
  if (result.type !== 'success') return false;
  await finishOAuthRedirect(result.url);
  return true;
}

// Completes a sign-in from a redirect URL (?code=… for PKCE, or #access_token=… for older links).
export async function finishOAuthRedirect(url: string) {
  const client = db();
  const parsed = new globalThis.URL(url.replace('#', url.includes('?') ? '&' : '?'));
  const params = parsed.searchParams;
  const errorDescription = params.get('error_description');
  if (errorDescription) throw new Error(errorDescription.replace(/\+/g, ' '));
  const code = params.get('code');
  if (code) {
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (error) throw new Error(error.message);
    return;
  }
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (access_token && refresh_token) {
    const { error } = await client.auth.setSession({ access_token, refresh_token });
    if (error) throw new Error(error.message);
  }
}

export async function signOut() {
  await db().auth.signOut();
}

export async function deleteAccount() {
  const { error } = await db().rpc('delete_account');
  fail(error, 'Could not delete your account');
  await db().auth.signOut({ scope: 'local' });
}

// ---------- Profile (account_preferences) ----------

type PreferencesRow = {
  display_name: string | null;
  gender: Gender | null;
  date_of_birth: string | null;
  age_years: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  weight_unit: WeightUnit;
  height_unit: HeightUnit;
  experience: string | null;
  weekly_goal: number | null;
  rest_seconds: number;
  onboarding_completed: boolean;
};

export type AccountProfile = Profile & { onboarded: boolean; restSeconds: number; suggestedName: string };

const PREF_COLUMNS =
  'display_name, gender, date_of_birth, age_years, height_cm, weight_kg, weight_unit, height_unit, experience, weekly_goal, rest_seconds, onboarding_completed';

export async function fetchProfile(user: User): Promise<AccountProfile> {
  const { data, error } = await db().from('account_preferences').select(PREF_COLUMNS).maybeSingle();
  fail(error, 'Could not load your profile');
  const p = data as PreferencesRow | null;
  const meta = (user.user_metadata ?? {}) as { full_name?: string; name?: string };
  const fallbackName = meta.full_name || meta.name || user.email?.split('@')[0] || 'Athlete';
  return {
    name: p?.display_name || fallbackName,
    handle: (user.email?.split('@')[0] ?? 'athlete').toLowerCase(),
    tagline: 'Building the habit',
    weight: Number(p?.weight_kg ?? 70),
    height: p?.height_cm ?? 170,
    measurementsDefault: p?.weight_kg == null || p?.height_cm == null,
    gender: p?.gender ?? 'Other',
    age: p?.date_of_birth ? ageFromDob(p.date_of_birth) : (p?.age_years ?? 25),
    dateOfBirth: p?.date_of_birth ?? undefined,
    weightUnit: p?.weight_unit ?? 'kg',
    heightUnit: p?.height_unit ?? 'cm',
    visibility: 'Private',
    experience: p?.experience ?? undefined,
    weeklyGoal: p?.weekly_goal ?? 4,
    restSeconds: p?.rest_seconds ?? 90,
    onboarded: !!p?.onboarding_completed,
    suggestedName: p?.display_name || meta.full_name || meta.name || '',
  };
}

export type ProfileUpdate = Partial<Omit<PreferencesRow, 'onboarding_completed'>> & { onboarding_completed?: boolean };

export async function saveProfile(update: ProfileUpdate) {
  const { error } = await db().from('account_preferences').upsert(update);
  fail(error, 'Could not save your profile');
}

export async function recordBody(localDate: string, weightKg: number, heightCm: number) {
  const { error } = await db()
    .from('body_measurements')
    .upsert({ local_date: localDate, weight_kg: Math.round(weightKg * 100) / 100, height_cm: Math.round(heightCm) });
  fail(error, 'Could not save your measurements');
}

// Bodyweight per day, oldest first.
export async function fetchBodyweights(): Promise<{ date: string; kg: number }[]> {
  const { data, error } = await db().from('body_measurements').select('local_date, weight_kg').not('weight_kg', 'is', null).order('local_date');
  fail(error, 'Could not load your measurements');
  return ((data ?? []) as { local_date: string; weight_kg: number }[]).map((r) => ({ date: r.local_date, kg: Number(r.weight_kg) }));
}

// ---------- Exercise catalog ----------

export async function fetchCatalogRows(): Promise<CatalogRow[]> {
  const { data, error } = await db().from('exercises').select('id, name, equipment, muscle_groups').eq('is_active', true);
  fail(error, 'Could not load exercises');
  return (data ?? []) as CatalogRow[];
}

export async function loadCatalog() {
  registerCatalog(await fetchCatalogRows());
}

// ---------- Routines (the app's "workouts") ----------

type RoutineRow = {
  id: string;
  name: string;
  position: number;
  auto_rest: boolean;
  routine_exercises: {
    id: string;
    exercise_id: string;
    position: number;
    notes: string | null;
    routine_sets: { position: number; target_reps: number; target_weight_kg: number | null; set_type: SetType }[];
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
    .select('id, name, position, auto_rest, routine_exercises(id, exercise_id, position, notes, routine_sets(position, target_reps, target_weight_kg, set_type))')
    .order('position');
  fail(error, 'Could not load your workouts');
  return ((data ?? []) as RoutineRow[]).map((r) => {
    const exercises: PlanExercise[] = [...r.routine_exercises]
      .sort((a, b) => a.position - b.position)
      .map((re) => ({
        id: re.id,
        exId: fromBackendId(re.exercise_id),
        notes: re.notes ?? undefined,
        sets: [...re.routine_sets]
          .sort((a, b) => a.position - b.position)
          .map((s) => ({ id: uid(), type: s.set_type ?? 'normal', kg: formatKg(Number(s.target_weight_kg ?? 0)), reps: String(s.target_reps) })),
      }));
    return { id: r.id, name: r.name, focus: focusOf(exercises), exercises, autoRest: r.auto_rest };
  });
}

const planJson = (w: Workout) =>
  w.exercises
    .filter((e) => e.sets.length > 0)
    .map((e) => ({
      exercise_id: toBackendId(e.exId),
      notes: e.notes?.trim() || null,
      sets: e.sets.map((s) => {
        const kg = parseFloat(s.kg) || 0;
        return { reps: Math.max(1, parseInt(s.reps, 10) || getExercise(e.exId).reps), weight_kg: kg > 0 ? kg : null, type: s.type };
      }),
    }));

// Creates or replaces a routine and its planned sets in one transaction (save_routine_plan).
export async function saveRoutine(w: Workout): Promise<string> {
  const { data, error } = await db().rpc('save_routine_plan', {
    target_routine_id: w.id,
    routine_name: w.name.trim() || 'Workout',
    routine_auto_rest: !!w.autoRest,
    plan: planJson(w),
  });
  fail(error, 'Could not save the workout');
  return data as string;
}

export async function deleteRoutine(id: string) {
  const { error } = await db().from('routines').delete().eq('id', id);
  fail(error, 'Could not delete the workout');
}

// ---------- Live workouts (saved as a draft while you train, so nothing is lost if the app closes) ----------

export async function startWorkoutDraft(routineId: string, localDate: string, sessionId: string) {
  const { error } = await db().rpc('start_workout_plan', { target_routine_id: routineId, workout_local_date: localDate, target_session_id: sessionId });
  fail(error, 'Could not start the workout');
}

const draftJson = (logged: LiveExercise[]) =>
  logged.map((e) => ({
    exercise_id: toBackendId(e.exId),
    sets: e.sets
      .filter((s) => (parseInt(s.reps, 10) || 0) > 0)
      .map((s) => {
        const kg = parseFloat(s.kg) || 0;
        return { reps: parseInt(s.reps, 10), weight_kg: kg > 0 ? kg : null, type: s.type, done: s.done, duration_seconds: s.done ? (s.duration ?? null) : null };
      }),
  }));

// activeSeconds (when finishing): the workout's active time, so pauses after leaving the app don't count.
export async function saveWorkoutDraft(sessionId: string, logged: LiveExercise[], complete = false, activeSeconds?: number) {
  const args = { target_session_id: sessionId, draft: draftJson(logged), complete, ...(complete && activeSeconds != null ? { active_seconds: Math.round(activeSeconds) } : {}) };
  const { error } = await db().rpc('save_workout_draft', args);
  if (error) {
    if (/one workout per day/.test(error.message)) throw new Error('You already finished a workout today.');
    fail(error, complete ? 'Could not finish the workout' : 'Could not save your progress');
  }
}

export async function discardWorkoutDraft(sessionId: string) {
  const { error } = await db().from('workout_sessions').delete().eq('id', sessionId).is('finished_at', null);
  fail(error, 'Could not discard the workout');
}

export type OpenDraft = { id: string; routineId: string | null; startedAt: number; localDate: string; exercises: LiveExercise[] };
// An unfinished workout from an earlier day: saved with its done sets (or removed) when the app opens.
export type StaleDraft = { id: string; name: string; localDate: string; doneSets: number };

// Saves a workout left open past its day with the sets that were done, or removes it if none were.
export async function closeStaleWorkout(sessionId: string, activeSeconds?: number): Promise<'saved' | 'discarded' | 'gone'> {
  const { data, error } = await db().rpc('close_stale_workout', { target_session_id: sessionId, ...(activeSeconds != null ? { active_seconds: Math.round(activeSeconds) } : {}) });
  fail(error, 'Could not save an unfinished workout');
  return data as 'saved' | 'discarded' | 'gone';
}

type DraftRow = {
  id: string;
  routine_id: string | null;
  started_at: string;
  local_date: string;
  workout_name: string | null;
  workout_session_exercises: {
    exercise_id: string;
    position: number;
    workout_sets: { position: number; reps: number; weight_kg: number | null; set_type: SetType; is_completed: boolean; duration_seconds: number | null }[];
  }[];
};

export async function fetchDraftRows(): Promise<DraftRow[]> {
  const { data, error } = await db()
    .from('workout_sessions')
    .select('id, routine_id, started_at, local_date, workout_name, workout_session_exercises(exercise_id, position, workout_sets(position, reps, weight_kg, set_type, is_completed, duration_seconds))')
    .is('finished_at', null)
    .order('started_at', { ascending: false });
  fail(error, 'Could not check for an unfinished workout');
  return (data ?? []) as DraftRow[];
}

// Unfinished workouts from earlier days. They're kept for the app to save (see closeStaleWorkout).
export function staleDrafts(rows: DraftRow[], today: string): StaleDraft[] {
  return rows
    .filter((r) => r.local_date < today)
    .map((r) => ({
      id: r.id,
      name: r.workout_name || 'Workout',
      localDate: r.local_date,
      doneSets: r.workout_session_exercises.reduce((n, e) => n + e.workout_sets.filter((s) => s.is_completed && s.reps > 0).length, 0),
    }));
}

// Today's newest unfinished workout, resumed when the app opens. Other unfinished workouts from today (left
// behind by an earlier start) are removed; ones from earlier days are handled by staleDrafts.
export function pickOpenDraft(rows: DraftRow[], history: History, today: string): OpenDraft | null {
  const todays = rows.filter((r) => r.local_date >= today);
  const fresh = todays.find((r) => r.routine_id);
  const extra = todays.filter((r) => r !== fresh);
  if (extra.length) void db().from('workout_sessions').delete().in('id', extra.map((r) => r.id)).is('finished_at', null);
  if (!fresh) return null;
  return {
    id: fresh.id,
    routineId: fresh.routine_id,
    startedAt: new Date(fresh.started_at).getTime(),
    localDate: fresh.local_date,
    exercises: [...fresh.workout_session_exercises]
      .sort((a, b) => a.position - b.position)
      .map((e) => {
        const exId = fromBackendId(e.exercise_id);
        const past = history[exId] ?? [];
        const seen: Record<SetType, number> = { warmup: 0, normal: 0, drop: 0 };
        return {
          id: uid(),
          exId,
          sets: [...e.workout_sets]
            .sort((a, b) => a.position - b.position)
            .map((s) => {
              const prev = past.filter((p) => p.type === s.set_type)[seen[s.set_type]++];
              return {
                id: uid(),
                type: s.set_type,
                kg: formatKg(Number(s.weight_kg ?? 0)),
                reps: String(s.reps),
                done: s.is_completed,
                duration: s.duration_seconds ?? undefined,
                previous: prev ? `${prev.kg}kg × ${prev.reps}` : '—',
              };
            }),
        };
      }),
  };
}

// Undo a finished workout (delete_workout).
export async function deleteWorkout(sessionId: string) {
  const { error } = await db().rpc('delete_workout', { target_session_id: sessionId });
  fail(error, 'Could not undo the workout');
}

// ---------- History ----------

type SessionRow = {
  id: string;
  workout_name: string;
  routine_id: string | null;
  started_at: string;
  finished_at: string;
  local_date: string;
  workout_session_exercises: {
    exercise_id: string;
    position: number;
    workout_sets: { position: number; reps: number; weight_kg: number | null; set_type: SetType }[];
  }[];
};

// Finished workouts, newest first. Bodyweight is the latest measurement on or before each day.
export async function fetchHistoryRows(limit = 200): Promise<SessionRow[]> {
  const { data, error } = await db()
    .from('workout_sessions')
    .select('id, workout_name, routine_id, started_at, finished_at, local_date, workout_session_exercises(exercise_id, position, workout_sets(position, reps, weight_kg, set_type))')
    .not('finished_at', 'is', null)
    .order('local_date', { ascending: false })
    .order('finished_at', { ascending: false })
    .range(0, limit - 1);
  fail(error, 'Could not load your history');
  return (data ?? []) as SessionRow[];
}

export async function fetchHistory(profile: Profile, bodyweights: { date: string; kg: number }[] = [], limit = 200): Promise<Session[]> {
  return mapSessions(await fetchHistoryRows(limit), profile, bodyweights);
}

// Bodyweights must be oldest first.
export function mapSessions(rows: SessionRow[], profile: Profile, bodyweights: { date: string; kg: number }[]): Session[] {
  const weightOn = (date: string) => {
    let kg = profile.weight;
    for (const b of bodyweights) if (b.date <= date) kg = b.kg;
    return kg;
  };
  return rows.map((s) => ({
    id: s.id,
    date: s.local_date,
    workoutId: s.routine_id ?? '',
    name: s.workout_name,
    minutes: Math.max(1, Math.round((new Date(s.finished_at).getTime() - new Date(s.started_at).getTime()) / 60000)),
    bodyweight: weightOn(s.local_date),
    height: profile.height,
    exercises: [...s.workout_session_exercises]
      .sort((a, b) => a.position - b.position)
      .map((e) => ({
        exId: fromBackendId(e.exercise_id),
        sets: [...e.workout_sets]
          .sort((a, b) => a.position - b.position)
          .map((x) => ({ kg: Number(x.weight_kg ?? 0), reps: x.reps, type: x.set_type ?? 'normal' })),
      })),
  }));
}

// ---------- Calendar, all-time stats and rest days ----------

export type CalendarDay = { local_date: string; workout_count: number; is_rest_day: boolean; day_status: 'trained' | 'rest' | 'scheduled' | 'skipped' | 'none' };

export async function fetchCalendar(start: string, end: string, today: string): Promise<CalendarDay[]> {
  const { data, error } = await db().rpc('get_workout_calendar', { range_start: start, range_end: end, today_local_date: today });
  fail(error, 'Could not load your calendar');
  return (data ?? []) as CalendarDay[];
}

export type ProfileStats = { training_days: number; rest_days: number; current_streak: number; best_streak: number; first_local_date: string | null };

export async function fetchStats(today: string): Promise<ProfileStats> {
  const { data, error } = await db().rpc('get_profile_stats', { today_local_date: today });
  fail(error, 'Could not load your stats');
  const row = ((data ?? []) as ProfileStats[])[0];
  return row ?? { training_days: 0, rest_days: 0, current_streak: 0, best_streak: 0, first_local_date: null };
}

// ---------- Strength Engine (scored in the database when a workout is finished) ----------

export async function fetchStrength(today: string): Promise<StrengthOverview> {
  const { data, error } = await db().rpc('get_strength_overview', { today_local_date: today, allow_experimental: true });
  fail(error, 'Could not load your strength score');
  return data as StrengthOverview;
}

// Re-scores past workouts (after a sex or date-of-birth change).
export async function recomputeStrength() {
  const { error } = await db().rpc('recompute_strength_scores');
  fail(error, 'Could not update your strength scores');
}

// ---------- Everything the app needs after sign-in, in one parallel round ----------

export type Bootstrap = {
  profile: AccountProfile;
  catalog: CatalogRow[];
  workouts: Workout[];
  sessions: Session[];
  calendar: CalendarDay[];
  stats: ProfileStats;
  strength: StrengthOverview | null;
  draft: OpenDraft | null;
  staleDrafts: StaleDraft[];
};

const buildLastSets = (list: Session[]): History => {
  const map: History = {};
  for (const s of list) for (const e of s.exercises) if (!map[e.exId]) map[e.exId] = e.sets.map((x) => ({ type: x.type, kg: String(x.kg), reps: String(x.reps) }));
  return map;
};

export async function loadEverything(user: User, today: string, calendarStart: string): Promise<Bootstrap> {
  const [profile, catalog, workouts, weights, historyRows, calendar, stats, draftRows, strength] = await Promise.all([
    fetchProfile(user),
    fetchCatalogRows(),
    fetchRoutines(),
    fetchBodyweights(),
    fetchHistoryRows(),
    fetchCalendar(calendarStart, today, today),
    fetchStats(today),
    fetchDraftRows(),
    fetchStrength(today).catch(() => null), // the Progress can live without it
  ]);
  registerCatalog(catalog);
  const sessions = mapSessions(historyRows, profile, weights);
  return { profile, catalog, workouts, sessions, calendar, stats, strength, draft: pickOpenDraft(draftRows, buildLastSets(sessions), today), staleDrafts: staleDrafts(draftRows, today) };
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
