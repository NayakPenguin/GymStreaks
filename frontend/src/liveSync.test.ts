// Live workout + "Edit plan" merging. Run: npx tsx src/liveSync.test.ts
import { deepStrictEqual, equal } from 'node:assert';
import { linkToPlan, LiveExercise, liveProgress, newArchive, syncSession, Workout } from './data';

const plan: Workout = {
  id: 'push', name: 'Push', focus: [],
  exercises: [
    { id: 'pe-bench', exId: 'bench', sets: [{ id: 'ps-b1', type: 'normal', kg: '40', reps: '8' }, { id: 'ps-b2', type: 'normal', kg: '40', reps: '8' }] },
    { id: 'pe-ohp', exId: 'ohp', sets: [{ id: 'ps-o1', type: 'normal', kg: '25', reps: '8' }] },
  ],
};
// A workout resumed from its saved draft: no planIds, first bench set done.
const resumed: LiveExercise[] = [
  { id: 'l1', exId: 'bench', sets: [{ id: 's1', type: 'normal', kg: '42.5', reps: '8', done: true, previous: '—' }, { id: 's2', type: 'normal', kg: '40', reps: '8', done: false, previous: '—' }] },
  { id: 'l2', exId: 'ohp', sets: [{ id: 's3', type: 'normal', kg: '25', reps: '8', done: false, previous: '—' }] },
];
const linked = linkToPlan(resumed, plan);
deepStrictEqual(linked.map((e) => e.planId), ['pe-bench', 'pe-ohp']);
deepStrictEqual([...(liveProgress(linked).get('pe-bench') ?? [])], ['ps-b1']);

// Reorder + add an exercise: the logged set survives (this used to reset everything after a resume).
const edited: Workout = { ...plan, exercises: [plan.exercises[1], plan.exercises[0], { id: 'pe-fly', exId: 'fly', sets: [{ id: 'ps-f1', type: 'normal', kg: '10', reps: '12' }] }] };
const archive = newArchive();
const afterEdit = syncSession(linked, plan, edited, {}, archive);
deepStrictEqual(afterEdit.map((e) => e.exId), ['ohp', 'bench', 'fly']);
equal(afterEdit[1].sets[0].done, true);
equal(afterEdit[1].sets[0].kg, '42.5');

// Remove bench, then undo: its progress comes back from the archive.
const removed: Workout = { ...edited, exercises: edited.exercises.filter((e) => e.id !== 'pe-bench') };
const afterRemove = syncSession(afterEdit, edited, removed, {}, archive);
equal(afterRemove.some((e) => e.exId === 'bench'), false);
const afterUndo = syncSession(afterRemove, removed, edited, {}, archive);
equal(afterUndo.find((e) => e.exId === 'bench')?.sets[0].done, true);

// Logged exercises that aren't in the plan are kept, not dropped.
const extra: LiveExercise[] = [...linked, { id: 'l9', exId: 'dips', sets: [{ id: 's9', type: 'normal', kg: '0', reps: '10', done: true, previous: '—' }] }];
equal(syncSession(extra, plan, edited, {}, newArchive()).some((e) => e.exId === 'dips'), true);
console.log('Live sync: resumed drafts re-linked, reorder/add keep sets, remove+undo restores, unplanned exercises kept passed.');
