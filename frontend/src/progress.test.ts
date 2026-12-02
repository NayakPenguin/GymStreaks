import { deepStrictEqual, equal } from 'node:assert';
import { exerciseHistory, exercisePR, Session, topLifts } from './progress';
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

const lifts = topLifts([
  { ...session('2026-11-30', [{ type: 'normal', kg: 60, reps: 5 }]), exercises: [{ exId: 'bench', sets: [{ type: 'normal', kg: 60, reps: 5 }] }, { exId: 'squat', sets: [{ type: 'warmup', kg: 200, reps: 5 }, { type: 'normal', kg: 100, reps: 5 }] }, { exId: 'pullup', sets: [{ type: 'normal', kg: 0, reps: 12 }] }] },
  session('2026-11-20', [{ type: 'normal', kg: 50, reps: 8 }]),
  { ...session('2026-11-10', []), exercises: [{ exId: 'curl', sets: [{ type: 'normal', kg: 20, reps: 10 }] }, { exId: 'deadlift', sets: [{ type: 'normal', kg: 120, reps: 3 }] }] },
]);
deepStrictEqual(lifts.map((l) => l.exId), ['deadlift', 'squat', 'bench']);
equal(lifts[2].kg, 60);
console.log('Top lifts: ranked by estimated 1RM, warm-ups and bodyweight sets ignored, top 3 only passed.');

const pr = exercisePR([session("2026-12-01", [{type:"warmup",kg:200,reps:20},{type:"normal",kg:60,reps:5},{type:"normal",kg:40,reps:10}])], "bench");
equal(pr?.kg, 40); equal(pr?.reps, 10);
