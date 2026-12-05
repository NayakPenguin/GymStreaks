// GymStreaks Strength Engine V1 — pure, dependency-free scoring (see /STRENGTH_ENGINE.md).
// The same formula runs in the database (backend/supabase/migrations/…_add_strength_engine.sql), which is the
// source of truth for signed-in users. This copy powers the demo and instant previews. Keep both in step:
// frontend/src/strength/engine.test.ts checks the regression examples from the spec.

export type Sex = 'male' | 'female';
export type Metric = 'kg_8rep_equivalent' | 'system_kg_8rep_equivalent' | 'strict_reps' | 'unrated';
export type Group = 'chest' | 'back' | 'shoulder_arms' | 'legs';
type Cell = string | number | boolean | null | undefined;
export type BenchmarkRow = Record<string, Cell> & { exercise_id: string };
export type Benchmarks = ReadonlyMap<string, BenchmarkRow>;

export const FORMULA_VERSION = 'v1';

export interface StrengthProfile {
  bodyweightKg?: number;
  heightCm?: number;
  age?: number;
  sex?: Sex;
}
export interface WorkingSet {
  weightKg: number; // external load; added weight for weighted pull-ups/dips
  reps: number;
  completed?: boolean; // omitted means completed
  warmup?: boolean;
}
export interface ExerciseScore {
  exerciseId: string;
  score: number;
  baseScore: number;
  estimated1RM: number | null;
  normalizedPerformance: number;
  qualifyingSets: number;
  setMultiplier: number;
  metric: Metric;
  defaultFields: string[];
}
export interface OverallScore {
  score: number | null;
  categoryScores: Record<Group, number | null>;
  coveragePct: number;
  knownContribution: number;
  provisional: boolean;
  experimental: boolean;
}

function numeric(v: Cell): number {
  if (typeof v !== 'number' && typeof v !== 'string') return NaN;
  if (typeof v === 'string' && !v.trim()) return NaN;
  return Number(v);
}
function positive(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}
// Per-exercise tuning from the benchmark sheet (see scripts/scoring-lab): priority 1–5 weights an exercise inside
// its group; difficulty divides its anchor weights (harder exercise = more points per kg). Missing or invalid values fall back to 3 and 1.
export function priorityOf(row: BenchmarkRow | undefined): number {
  const p = numeric(row?.priority);
  return Number.isInteger(p) && p >= 1 && p <= 5 ? p : 3;
}
export function difficultyOf(row: BenchmarkRow | undefined): number {
  const d = numeric(row?.difficulty);
  return d >= 0.5 && d <= 2 ? d : 1;
}

function interpolate(x: number, l: number, m: number, u: number): number {
  if (x < l) return (15 * x) / l;
  if (x < m) return 15 + (35 * (x - l)) / (m - l);
  if (x < u) return 50 + (35 * (x - m)) / (u - m);
  return 85 + (15 * (x - u)) / (u - m);
}

export function calculateExerciseScore(
  exerciseId: string,
  profile: StrengthProfile,
  sets: readonly WorkingSet[],
  benchmarks: Benchmarks,
): ExerciseScore | null {
  const row = benchmarks.get(exerciseId);
  if (!row) return null;
  const metric = row.metric as Metric;
  if (!['kg_8rep_equivalent', 'system_kg_8rep_equivalent', 'strict_reps'].includes(metric)) return null;

  const sex = profile.sex ?? 'male';
  if (sex !== 'male' && sex !== 'female') return null;
  const refBw = numeric(row[`reference_${sex}_kg`]);
  const bw = profile.bodyweightKg ?? refBw;
  const age = profile.age ?? 23;
  const height = profile.heightCm ?? 173;
  if (!positive(refBw) || !positive(bw) || !positive(height) || !Number.isFinite(age) || age < 18) return null;
  const defaultFields = (['sex', 'bodyweightKg', 'age', 'heightCm'] as const).filter((k) => profile[k] == null);

  // Difficulty = how hard the exercise is. The anchors are divided by it, so 1.1 means ~10% less weight earns the
  // same points (more points for the same lift); 0.9 means more weight is needed. 1 = as benchmarked.
  const difficulty = difficultyOf(row);
  const [l, m, u] = [15, 50, 85].map((n) => numeric(row[`${sex}_${n}`]) / difficulty);
  if (![l, m, u].every(positive) || !(l < m && m < u)) return null;
  const eligible = sets.filter(
    (s) => s.completed !== false && !s.warmup && Number.isInteger(s.reps) && s.reps >= 1 && Number.isFinite(s.weightKg) && s.weightKg >= 0,
  );

  let x: number;
  let e1rm: number | null = null;
  let count: number;
  let multiplier = 1;
  if (metric === 'strict_reps') {
    const strict = eligible.filter((s) => s.weightKg === 0);
    if (!strict.length) return null;
    x = Math.max(...strict.map((s) => s.reps));
    count = 1;
  } else {
    const p = numeric(row.bodyweight_exponent);
    const refReps = numeric(row.reference_reps);
    // V1 supports the existing CSV's eight-rep / three-set protocol.
    if (!Number.isFinite(p) || p < 0 || refReps !== 8 || numeric(row.reference_sets) !== 3) return null;
    const estimates = eligible
      .filter((s) => s.reps <= 10)
      .map((s) => {
        const load = s.weightKg + (metric === 'system_kg_8rep_equivalent' ? bw : 0);
        return load * (s.reps === 1 ? 1 : 1 + s.reps / 30);
      })
      .filter(positive);
    if (!estimates.length) return null;
    const best = Math.max(...estimates);
    e1rm = best;
    count = estimates.filter((e) => e >= 0.85 * best).length;
    multiplier = [0.94, 0.97, 1, 1.02, 1.03, 1.04][Math.min(count, 6) - 1];
    x = (best / (1 + refReps / 30)) * Math.pow(refBw / bw, p);
  }
  const baseScore = interpolate(x, l, m, u);
  const score = baseScore * multiplier;
  if (!Number.isFinite(score)) return null;
  return {
    exerciseId,
    score,
    baseScore,
    estimated1RM: e1rm,
    normalizedPerformance: x,
    qualifyingSets: count,
    setMultiplier: multiplier,
    metric,
    defaultFields,
  };
}

// Input: one current (e.g. median-smoothed) score per exercise ID.
export function calculateOverallScore(
  latestScores: readonly ExerciseScore[],
  benchmarks: Benchmarks,
  options: { allowExperimental?: boolean } = {},
): OverallScore {
  // Each group is a priority-weighted average: an exercise with priority 5 counts five times as much as one with 1.
  const groups: Record<Group, { score: number; weight: number }[]> = { chest: [], back: [], shoulder_arms: [], legs: [] };
  const unique = new Map(latestScores.map((s) => [s.exerciseId, s]));
  let usedExperimental = false;
  let usedDefaults = false;
  for (const s of unique.values()) {
    const row = benchmarks.get(s.exerciseId);
    if (!row || !Number.isFinite(s.score) || s.score < 0) continue;
    const group = row.movement_candidate as Group;
    if (!Object.prototype.hasOwnProperty.call(groups, group)) continue;
    if (row.metric !== 'kg_8rep_equivalent' && row.metric !== 'system_kg_8rep_equivalent') continue;
    if (s.metric !== row.metric) continue;
    const approved = String(row.overall_eligible_now).toLowerCase() === 'true';
    if (!approved && !options.allowExperimental) continue;
    if (!approved) usedExperimental = true;
    if (s.defaultFields.length) usedDefaults = true;
    groups[group].push({ score: s.score, weight: priorityOf(row) });
  }
  const keys: Group[] = ['chest', 'back', 'shoulder_arms', 'legs'];
  const categoryScores = {} as Record<Group, number | null>;
  for (const g of keys) {
    const a = groups[g];
    const weight = a.reduce((sum, v) => sum + v.weight, 0);
    categoryScores[g] = a.length ? a.reduce((sum, v) => sum + v.score * v.weight, 0) / weight : null;
  }
  const measured = keys.filter((g) => categoryScores[g] !== null);
  const knownContribution = 2.5 * measured.reduce((sum, g) => sum + categoryScores[g]!, 0);
  return {
    score: measured.length === 4 ? knownContribution : null,
    categoryScores,
    coveragePct: measured.length * 25,
    knownContribution,
    provisional: measured.length !== 4 || usedExperimental || usedDefaults,
    experimental: usedExperimental,
  };
}
