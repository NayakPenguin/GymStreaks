// Run with: npx tsx src/strength/suggest.test.ts
// Starter weights follow the experience level and the scoring lab's per-exercise difficulty.
import { BenchmarkRow, benchmarks, calculateExerciseScore } from './index';
import { suggestedKg, TARGET } from './suggest';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
};

const male70 = (experience: string) => ({ sex: 'male' as const, bodyweightKg: 70, experience });
const levels = ['Beginner', 'Intermediate', 'Advanced'];

for (const id of ['barbell-bench-press', 'back-squat', 'leg-press', 'dumbbell-hammer-curl', 'lat-pulldown']) {
  const kg = levels.map((l) => suggestedKg(id, male70(l), 8)!);
  check(`${id}: beginner < intermediate < advanced`, kg[0] < kg[1] && kg[1] < kg[2], kg.join(' / '));
  // The suggestion scores close to the level's target (rounding to the plate step moves it a little).
  levels.forEach((l, i) => {
    const s = calculateExerciseScore(id, male70(l), [8, 8, 8].map((reps) => ({ weightKg: kg[i], reps })), benchmarks)!.score;
    check(`${id} ${l} scores near ${TARGET[l]}`, Math.abs(s - TARGET[l]) <= 8, s.toFixed(1));
  });
}

// Difficulty below 1 (leg press 0.9) asks for more weight than the raw anchors would.
const writable = benchmarks as unknown as Map<string, BenchmarkRow>; // swapped back right after
const leg = benchmarks.get('leg-press')!;
const flat = suggestedKg('leg-press', male70('Intermediate'), 8)!;
writable.set('leg-press', { ...leg, difficulty: 1 });
const neutral = suggestedKg('leg-press', male70('Intermediate'), 8)!;
writable.set('leg-press', leg);
check('lower difficulty → heavier start', flat > neutral, `${flat} vs ${neutral}`);

// Bodyweight-only exercises keep the library default.
check('push-up has no kg suggestion', suggestedKg('push-up', male70('Advanced')) === null);

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log('Starter weights: levels ordered, scores near target, difficulty applied passed');
