import loadMetadata from '../exerciseLoadMetadata.json';
// Personalized starting weights (change request 30 Nov 2026, #3), worked backwards from the Strength Engine
// benchmarks (gymstreaks_benchmarks.csv, tuned in the scoring lab): pick a target score for the user's experience
// level, invert the score curve for their sex (with the exercise's difficulty, exactly as scoring does), scale to
// their bodyweight, adjust for the exercise's reps and round to the equipment's plate step. Height does not change
// the suggestion (V1 has no validated height curve). Previously logged weights always win over suggestions.
import { getExercise, Workout } from '../data';
import { toBackendId } from '../lib/catalog';
import { benchmarks, difficultyOf, Sex } from './index';

export type SuggestionProfile = { sex?: Sex; bodyweightKg?: number; experience?: string };

// Target exercise score for each experience level (onboarding: Beginner < 6 months, Intermediate 6 months–2 years,
// Advanced 2+ years). 50 ≈ a typical trained lifter; the targets sit a little under each level's usual scores so
// the first sessions feel manageable and the weights go up from there.
export const TARGET: Record<string, number> = { Beginner: 25, Intermediate: 50, Advanced: 70 };
const DEFAULT_TARGET = 35;

// Inverse of the engine's three-anchor curve: score → reference-profile 8-rep working weight.
function invert(score: number, l: number, m: number, u: number) {
  if (score < 15) return (score / 15) * l;
  if (score < 50) return l + ((score - 15) / 35) * (m - l);
  if (score < 85) return m + ((score - 50) / 35) * (u - m);
  return u + ((score - 85) / 15) * (u - m);
}

export const weightStepKg = (exId: string): number => {
  const metadata = loadMetadata as Record<string, {weightStepKg: number}>;
  return metadata[toBackendId(exId)]?.weightStepKg ?? 2.5;
};

// Suggested working weight (kg) for an app exercise at its default reps, or null to keep the library default.
export function suggestedKg(exId: string, profile: SuggestionProfile, reps = getExercise(exId).reps): number | null {
  const row = benchmarks.get(toBackendId(exId));
  if (!row || (row.metric !== 'kg_8rep_equivalent' && row.metric !== 'system_kg_8rep_equivalent')) return null;
  const sex: Sex = profile.sex ?? 'male';
  // Anchors divided by difficulty, as in scoring: a "harder" exercise needs less weight for the same score.
  const d = difficultyOf(row);
  const l = Number(row[`${sex}_15`]) / d;
  const m = Number(row[`${sex}_50`]) / d;
  const u = Number(row[`${sex}_85`]) / d;
  const refBw = Number(row[`reference_${sex}_kg`]);
  const p = Number(row.bodyweight_exponent);
  if (![l, m, u, refBw].every((n) => Number.isFinite(n) && n > 0) || !(l < m && m < u) || !Number.isFinite(p)) return null;
  const bw = profile.bodyweightKg && profile.bodyweightKg > 0 ? profile.bodyweightKg : refBw;

  const target = TARGET[profile.experience ?? ''] ?? DEFAULT_TARGET;
  let load8 = invert(target, l, m, u) * Math.pow(bw / refBw, p); // 8-rep weight at the user's bodyweight
  if (row.metric === 'system_kg_8rep_equivalent') load8 = Math.max(0, load8 - bw); // added weight on top of bodyweight
  const r = Math.min(Math.max(reps, 1), 20);
  const load = (load8 * (1 + 8 / 30)) / (r === 1 ? 1 : 1 + r / 30);

  const step = weightStepKg(exId);
  const rounded = Math.max(row.metric === 'system_kg_8rep_equivalent' ? 0 : step, Math.round(load / step) * step);
  const isBar = String(row.load_convention ?? '').includes('total bar');
  return isBar ? Math.max(20, rounded) : rounded; // an empty Olympic bar is 20 kg
}

// Starter workouts with personalized weights. Warm-ups stay at half the working weight; drop sets at 75%.
export function personalizeWorkouts(workouts: Workout[], profile: SuggestionProfile): Workout[] {
  return workouts.map((w) => ({
    ...w,
    exercises: w.exercises.map((e) => {
      const working = e.sets.find((s) => s.type === 'normal');
      const kg = suggestedKg(e.exId, profile, working ? parseInt(working.reps, 10) || undefined : undefined);
      if (kg === null) return e;
      return {
        ...e,
        sets: e.sets.map((s) => {
          const step = weightStepKg(e.exId);
          const v = s.type === 'warmup' ? Math.floor(kg / 2 / step) * step : s.type === 'drop' ? Math.round((kg * 0.75) / step) * step : kg;
          return { ...s, kg: String(Math.max(0, v)) };
        }),
      };
    }),
  }));
}

// The profile the exercise picker uses for suggestions (set by the app when the profile loads or changes).
let current: SuggestionProfile = {};
let logged: Record<string, number> = {};
let loggedReps: Record<string, number> = {}; // last logged working weight per exercise
export const setSuggestionContext = (profile: SuggestionProfile, lastLogged: Record<string, number>, lastReps: Record<string, number> = {}) => {
  current = profile;
  logged = lastLogged;
  loggedReps = lastReps;
};
// Starting weight for a newly added exercise: what you lifted last time, otherwise a personalized suggestion.
export const startingKg = (exId: string) => logged[exId] ?? suggestedKg(exId, current) ?? getExercise(exId).kg;

export const startingReps = (exId: string) => loggedReps[exId] ?? getExercise(exId).reps;
