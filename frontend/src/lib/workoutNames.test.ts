// Run: npx tsx src/lib/workoutNames.test.ts
import { deepStrictEqual, equal } from 'node:assert';
import { dedupeNames, isDefaultName, nameTaken, uniqueName } from './workoutNames';

equal(isDefaultName('New Workout'), true);
equal(isDefaultName('new workout 3'), true);
equal(isDefaultName('Push Day'), false);
equal(nameTaken(' push  day ', ['Push Day']), true);
equal(nameTaken('Pull Day', ['Push Day']), false);
equal(uniqueName('Push Day', ['Push Day']), 'Push Day 2');
equal(uniqueName('Push Day', ['Push Day', 'Push Day 2']), 'Push Day 3');
equal(uniqueName('Push Day 2', ['Push Day 2']), 'Push Day 3');
equal(uniqueName('Legs', ['Push Day']), 'Legs');
deepStrictEqual(
  dedupeNames([{ id: 'a', name: 'Push Day' }, { id: 'b', name: 'Pull Day' }, { id: 'c', name: 'push day' }, { id: 'd', name: 'Push Day' }]).map((p) => [p.id, p.name]),
  [['c', 'push day 2'], ['d', 'Push Day 3']],
);
console.log('Workout names: defaults, case-insensitive clashes, next free number, dedupe passed.');
