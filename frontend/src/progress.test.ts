import { deepStrictEqual, equal } from 'node:assert';
import { exerciseHistory, Session } from './progress';
const session = (date: string, sets: Session['exercises'][number]['sets']): Session => ({ id: date, date, workoutId: 'push', name: 'Push', minutes: 30, bodyweight: 72, height: 173, exercises: [{ exId: 'bench', sets }] });
const records = [
  session('2026-12-01', [{ type: 'warmup', kg: 20, reps: 10 }]),
  session('2026-11-29', [{ type: 'warmup', kg: 80, reps: 2 }, { type: 'normal', kg: 50, reps: 8 }, { type: 'normal', kg: 50, reps: 10 }]),
  session('2026-11-27', []),
  session('2026-11-25', [{ type: 'normal', kg: 45, reps: 8 }]),
];
const history = exerciseHistory(records, 'bench');
deepStrictEqual(history.map((h) => h.date), ['2026-11-25', '2026-11-29']);
equal(history[1].sets, 2);
equal(history[1].kg, 50);
equal(history[1].reps, 10);
deepStrictEqual(exerciseHistory(records, 'squat'), []);
console.log('Exercise history: chronological order, top working set, empty and warm-up-only sessions passed.');
