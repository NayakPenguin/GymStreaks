// Strength Engine helpers: turn workout history into session scores, current per-exercise scores and the overall
// score over time. Signed-in users get this from the database (get_strength_overview); the demo computes it here.
import data from './benchmarks.json';
import { BenchmarkRow, Benchmarks, calculateExerciseScore, calculateOverallScore, ExerciseScore, Group, OverallScore, Sex } from './engine';

export * from './engine';

export const BENCHMARK_VERSION: string = data.version;
export const benchmarks: Benchmarks = new Map((data.rows as BenchmarkRow[]).map((r) => [r.exercise_id, r]));

// Overview shape shared by the database RPC and the local computation.
export type StrengthOverview = {
  benchmarkVersion: string;
  overall: OverallScore;
  exercises: { exerciseId: string; score: number; sessions: number; lastDate: string; stale: boolean; group: Group | 'accessory' }[];
  history: { date: string; score: number | null; knownContribution: number; coveragePct: number }[];
  sessionScores: Record<string, Record<string, number>>; // session id → backend exercise id → score
};

export const STALE_DAYS = 90;
export const GROUPS: Group[] = ['chest', 'back', 'shoulder_arms', 'legs'];
export const GROUP_LABELS: Record<Group, string> = { chest: 'Chest', back: 'Back', shoulder_arms: 'Arms', legs: 'Legs' };

export const sexOf = (gender: string | undefined): Sex | undefined => (gender === 'Male' ? 'male' : gender === 'Female' ? 'female' : undefined);

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

type SessionInput = {
  id: string;
  date: string; // YYYY-MM-DD
  bodyweightKg?: number;
  exercises: { exerciseId: string; sets: { kg: number; reps: number; warmup: boolean }[] }[];
};

// Scores every exercise in every session, then builds current scores and the overall history (no future data).
export function computeOverview(
  sessions: SessionInput[],
  profile: { sex?: Sex; age?: number; heightCm?: number },
  today: string,
  options: { allowExperimental?: boolean } = { allowExperimental: true },
): StrengthOverview {
  const ordered = [...sessions].sort((a, b) => a.date.localeCompare(b.date));
  const sessionScores: StrengthOverview['sessionScores'] = {};
  const byExercise = new Map<string, { date: string; score: ExerciseScore }[]>();
  for (const s of ordered) {
    for (const e of s.exercises) {
      const result = calculateExerciseScore(
        e.exerciseId,
        { ...profile, bodyweightKg: s.bodyweightKg },
        e.sets.map((x) => ({ weightKg: x.kg, reps: x.reps, warmup: x.warmup })),
        benchmarks,
      );
      if (!result) continue;
      (sessionScores[s.id] ??= {})[e.exerciseId] = result.score;
      const list = byExercise.get(e.exerciseId) ?? [];
      list.push({ date: s.date, score: result });
      byExercise.set(e.exerciseId, list);
    }
  }

  // Current score per exercise as of a date: median of its last up-to-three session scores.
  const currentAsOf = (date: string) => {
    const out: ExerciseScore[] = [];
    for (const list of byExercise.values()) {
      const upto = list.filter((x) => x.date <= date).slice(-3);
      if (!upto.length) continue;
      const last = upto[upto.length - 1].score;
      out.push({ ...last, score: median(upto.map((x) => x.score.score)), defaultFields: last.defaultFields });
    }
    return out;
  };

  const dates = [...new Set(ordered.filter((s) => sessionScores[s.id]).map((s) => s.date))];
  const history = dates.map((date) => {
    const o = calculateOverallScore(currentAsOf(date), benchmarks, options);
    return { date, score: o.score, knownContribution: o.knownContribution, coveragePct: o.coveragePct };
  });

  const current = currentAsOf(today);
  const exercises = current
    .map((c) => {
      const list = byExercise.get(c.exerciseId)!;
      const lastDate = list[list.length - 1].date;
      const group = (benchmarks.get(c.exerciseId)?.movement_candidate as Group | 'accessory') ?? 'accessory';
      return { exerciseId: c.exerciseId, score: c.score, sessions: list.length, lastDate, stale: daysBetween(lastDate, today) > STALE_DAYS, group };
    })
    .sort((a, b) => b.lastDate.localeCompare(a.lastDate));

  return {
    benchmarkVersion: BENCHMARK_VERSION,
    overall: calculateOverallScore(current, benchmarks, options),
    exercises,
    history,
    sessionScores,
  };
}

export const formatScore = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '');
