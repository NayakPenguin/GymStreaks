// Regression examples from STRENGTH_ENGINE.md §5. Run: npx tsx src/strength/engine.test.ts
import { benchmarks, calculateExerciseScore, calculateOverallScore, computeOverview, ExerciseScore } from './index';

let failed = 0;
const near = (label: string, got: number | null | undefined, want: number | null, tol = 0.001) => {
  const ok = want === null ? got == null : got != null && Math.abs(got - want) <= tol;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}: got ${got}, want ${want}`);
};
const sets = (weightKg: number, reps = 8, n = 3) => Array.from({ length: n }, () => ({ weightKg, reps }));
const male72 = { bodyweightKg: 72, heightCm: 173, age: 23, sex: 'male' as const };
const male70 = { ...male72, bodyweightKg: 70 };

near('curl 5kg', calculateExerciseScore('barbell-curl', male72, sets(5), benchmarks)?.score, 15);
near('curl 20kg', calculateExerciseScore('barbell-curl', male72, sets(20), benchmarks)?.score, 50);
near('curl 40kg', calculateExerciseScore('barbell-curl', male72, sets(40), benchmarks)?.score, 85);
near('curl 40kg x2 sets', calculateExerciseScore('barbell-curl', male72, sets(40, 8, 2), benchmarks)?.score, 82.45);
near('curl 60kg', calculateExerciseScore('barbell-curl', male72, sets(60), benchmarks)?.score, 100);
near('pulldown 43kg', calculateExerciseScore('lat-pulldown', male72, sets(43), benchmarks)?.score, 50);
near('pulldown 70kg 23x6', calculateExerciseScore('lat-pulldown', male70, sets(23, 6), benchmarks)?.score, 24.0058, 0.0001);
near('pulldown 70kg 43x6', calculateExerciseScore('lat-pulldown', male70, sets(43, 6), benchmarks)?.score, 48.1413, 0.0001);
near('unknown exercise', calculateExerciseScore('nope', male72, sets(40), benchmarks)?.score, null);
near('warm-ups ignored', calculateExerciseScore('barbell-curl', male72, [...sets(20), { weightKg: 60, reps: 8, warmup: true }], benchmarks)?.score, 50);
near('under 18 rejected', calculateExerciseScore('barbell-curl', { ...male72, age: 16 }, sets(20), benchmarks)?.score, null);

const four = (
  [
    ['barbell-bench-press', 45],
    ['lat-pulldown', 43],
    ['back-squat', 60],
    ['overhead-press', 30],
  ] as const
).map(([id, w]) => calculateExerciseScore(id, male72, sets(w), benchmarks)!) as ExerciseScore[];
const preview = calculateOverallScore(four, benchmarks, { allowExperimental: true });
near('overall preview (4 x 50)', preview.score, 500);
near('overall coverage', preview.coveragePct, 100);
near('overall production (none approved)', calculateOverallScore(four, benchmarks).score, null);
const one = calculateOverallScore([four[0]], benchmarks, { allowExperimental: true });
near('one category: no overall', one.score, null);
near('one category: coverage', one.coveragePct, 25);

// Body-group coverage, averaging, deduplication and eligibility.
const score = (id: string, kg: number) => calculateExerciseScore(id, male72, sets(kg), benchmarks)!;
const overallOf = (xs: ExerciseScore[]) => calculateOverallScore(xs, benchmarks, { allowExperimental: true });
near('bench only counts toward Chest', one.categoryScores.chest, 50);
near('bench does not unlock Shoulder & Arms', one.categoryScores.shoulder_arms, null);
const oldSplit = overallOf([four[0], four[1], four[2], score('conventional-deadlift', 75)]);
near('squat plus deadlift still leaves shoulders missing', oldSplit.score, null);
near('old split covers three body groups', oldSplit.coveragePct, 75);
near('curl unlocks Shoulder & Arms', overallOf([four[0], four[1], four[2], score('barbell-curl', 20)]).score, 500);
near('duplicate exercise cannot inflate overall', overallOf([...four, four[0]]).score, 500);
near('distinct leg scores are averaged', overallOf([...four, { ...score('conventional-deadlift', 75), score: 70 }]).categoryScores.legs, 60);
near('strict reps do not unlock Chest', overallOf([score('push-up', 0)]).coveragePct, 0);
const completeHistory = computeOverview(four.map((e, i) => ({
  id: `coverage-${i}`, date: `2026-02-0${i + 1}`, bodyweightKg: 72,
  exercises: [{ exerciseId: e.exerciseId, sets: sets([45, 43, 60, 30][i]).map((x) => ({ kg: x.weightKg, reps: x.reps, warmup: false })) }],
})), male72, '2026-02-05');
near('history stays locked before fourth group', completeHistory.history[2].score, null);
near('history unlocks on fourth group', completeHistory.history[3].score, 500);

// History: latest scored session, no future data.
const ov = computeOverview(
  [10, 20, 30, 40].map((w, i) => ({
    id: `s${i}`,
    date: `2026-01-0${i + 1}`,
    bodyweightKg: 72,
    exercises: [{ exerciseId: 'barbell-curl', sets: sets(w).map((s) => ({ kg: s.weightKg, reps: s.reps, warmup: false })) }],
  })),
  { sex: 'male', age: 23 },
  '2026-01-05',
);
near('current = latest (20/30/40 kg → 40 kg score)', ov.exercises[0].score, calculateExerciseScore('barbell-curl', male72, sets(40), benchmarks)!.score);
near('history points', ov.history.length, 4);

// Priority and difficulty (scoring lab columns). Defaults (3, 1) leave scores as they were.
const tuned = new Map(benchmarks);
const tweak = (id: string, patch: Record<string, number>) => tuned.set(id, { ...benchmarks.get(id)!, ...patch });
near('difficulty 1 = unchanged', calculateExerciseScore('barbell-curl', male72, sets(20), tuned)?.score, 50);
tweak('barbell-curl', { difficulty: 0.5 }); // harder to score: anchors 10/40/80 kg, so 20 kg sits between the 15 and 50 anchors
near('difficulty 0.5 needs double the weight', calculateExerciseScore('barbell-curl', male72, sets(20), tuned)?.score, 15 + (35 * (20 - 10)) / (40 - 10));
tweak('barbell-curl', { difficulty: 2 }); // anchors 2.5/10/20 kg: 20 kg now hits the 85 anchor
near('difficulty 2 = more points for the same lift', calculateExerciseScore('barbell-curl', male72, sets(20), tuned)?.score, 85);
tweak('barbell-curl', { difficulty: 99 }); // out of range → treated as 1
near('invalid difficulty ignored', calculateExerciseScore('barbell-curl', male72, sets(20), tuned)?.score, 50);
const chestA = calculateExerciseScore('barbell-bench-press', male72, sets(45), benchmarks)!; // 50
const chestB = calculateExerciseScore('dumbbell-fly', male72, sets(30), benchmarks)!;
tweak('barbell-bench-press', { priority: 3 });
tweak('dumbbell-fly', { priority: 3 });
const equal = calculateOverallScore([chestA, chestB], tuned, { allowExperimental: true }).categoryScores.chest!;
near('equal priorities = plain average', equal, (chestA.score + chestB.score) / 2);
tweak('barbell-bench-press', { priority: 5 });
tweak('dumbbell-fly', { priority: 1 });
near('priority 5 vs 1 = 5:1 weighted average', calculateOverallScore([chestA, chestB], tuned, { allowExperimental: true }).categoryScores.chest, (chestA.score * 5 + chestB.score) / 6);

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log('\nAll strength engine checks passed');
