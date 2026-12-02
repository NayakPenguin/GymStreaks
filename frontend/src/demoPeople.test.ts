/// <reference types="node" />
// Run by compiling this file to a temporary CommonJS directory with TypeScript, then Node.
import { strict as assert } from 'node:assert';
import { buildDemoPeople } from './demoPeople';
import { exercisePR, isoDate } from './progress';
import { toBackendId } from './lib/catalog';
import { computeOverview } from './strength';

const today = new Date(2026, 11, 1);
const allPeople = buildDemoPeople(today);
assert.equal(allPeople.length,6);
assert.equal(allPeople[0].sessions.length,0);
assert.equal(allPeople[1].sessions.length,1);
const people = allPeople.filter(person => ['a','b','c','d'].includes(person.id));
assert.deepEqual(allPeople, buildDemoPeople(today), 'fixtures are deterministic');
assert.equal(people.length, 4);
const results = people.map((person) => {
  assert.ok(person.sessions.every((session, i, all) => (person.id === 'c' ? session.date <= isoDate(today) : session.date < isoDate(today)) && (!i || session.date <= all[i - 1].date)), 'history has no future entries and is newest first');
  assert.ok(person.sessions.every((session) => session.bodyweight === person.profile.weight && session.height === person.profile.height));
  const overview = computeOverview(person.sessions.map((session) => ({
    id: session.id, date: session.date, bodyweightKg: session.bodyweight,
    exercises: session.exercises.map((exercise) => ({ exerciseId: toBackendId(exercise.exId), sets: exercise.sets.map((set) => ({ kg: set.kg, reps: set.reps, warmup: set.type === 'warmup' })) })),
  })), { sex: 'male', age: person.profile.age, heightCm: person.profile.height }, isoDate(today));
  console.log(`${person.name}: ${person.sessions.length} workouts; coverage ${overview.overall.coveragePct}%; score ${overview.overall.score}`);
  return overview;
});
assert.equal(people[2].sessions[0].date, isoDate(today), 'Person C has a completed workout today');
assert.equal(people[2].sessions[0].minutes, 82);
assert.equal(people[0].sessions.length, 2);
assert.deepEqual(people[0].sessions.flatMap((session) => session.exercises.map((exercise) => exercise.exId)).sort(), ['bench', 'lat-pulldown']);
assert.equal(results[0].overall.coveragePct, 50);
assert.equal(results[0].overall.score, null);
assert.equal(results[0].overall.categoryScores.shoulder_arms, null);
assert.equal(results[0].overall.categoryScores.legs, null);
for (const i of [1, 2, 3]) {
  assert.equal(results[i].overall.coveragePct, 100);
  assert.ok(results[i].overall.score !== null);
}
assert.equal(people[1].sessions.at(-1)?.date, '2026-09-01');
assert.equal(people[2].sessions.at(-1)?.date, '2025-12-01');
assert.equal(people[3].sessions.at(-1)?.date, '2025-12-01');
const c = results[2].history.filter((point) => point.score !== null && point.date < isoDate(today)).map((point) => point.score!);
assert.ok(c.at(-1)! > c[0], 'Year-long profile gains overall with deliberately varied sessions');
const d = results[3].history.filter((point) => point.score !== null).map((point) => point.score!);
assert.ok(Math.max(...d) - Math.min(...d.slice(Math.floor(d.length / 2))) > 100, 'Person D has a visible setback');
assert.ok(d.at(-1)! - Math.min(...d.slice(Math.floor(d.length / 2))) > 80, 'Person D recovers after the setback');
assert.notDeepEqual(c, d);
console.log('Demo person coverage, date ranges, isolation and trend checks passed.');

assert.ok(results[2].history.at(-1)!.score! < c.at(-1)!, 'Latest score reflects today’s lower performance without median smoothing');

for (const id of ['c', 'd']) {
  const person = allPeople.find(p => p.id === id)!;
  const pr = exercisePR(person.sessions, 'bench')!;
  const maxWeight = Math.max(...person.sessions.flatMap(s => s.exercises.filter(e => e.exId === 'bench').flatMap(e => e.sets.filter(x => x.type !== 'warmup').map(x => x.kg))));
  assert.ok(pr.kg < maxWeight, 'PR and heaviest set differ in the year-long histories');
}
