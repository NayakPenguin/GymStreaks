/// <reference types="node" />
import { strict as assert } from 'node:assert';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { seedWorkouts } from '../data';
import { buildDemoPeople } from '../demoPeople';
import { toBackendId } from '../lib/catalog';
import { computeOverview } from '../strength';
import { exportWorkoutData, JSON_EXAMPLE, materializeWorkouts, parseWorkoutFile } from './workoutFormat';
import { buildWorkoutWorkbook } from './workbook';
import { buildProgressPdf, buildWorkoutPdf } from './pdfReports';

async function main() {
  const portable = exportWorkoutData(seedWorkouts);
  assert.deepEqual(parseWorkoutFile(JSON.stringify(portable)), portable, 'JSON export round-trips every plan and set');
  let id = 0;
  const copies = materializeWorkouts(portable, () => `fresh-${id++}`);
  assert.ok(copies.every((workout, i) => workout.id !== seedWorkouts[i].id));
  assert.deepEqual(exportWorkoutData(copies), portable, 'import preserves all targets and set types');
  for (const bad of ['{', '{}', '{"version":2,"workouts":[]}', JSON_EXAMPLE.replace('barbell-bench-press', 'missing-exercise'), JSON_EXAMPLE.replace('"kg": 40', '"kg": -1'), JSON_EXAMPLE.replace('"reps": 8', '"reps": 2.5'), JSON_EXAMPLE.replace('"type": "normal"', '"type": "invalid"')]) assert.throws(() => parseWorkoutFile(bad), /JSON format is not correct/);
  const notes = structuredClone(seedWorkouts);
  notes[0].exercises[0].notes = 'Control the descent & pause <1 sec>.';
  assert.deepEqual(parseWorkoutFile(JSON.stringify(exportWorkoutData(notes))), exportWorkoutData(notes));
  const malformed = JSON.parse(JSON_EXAMPLE); malformed.workouts.push({ name: 'Bad second plan', exercises: [{ exerciseId: 'missing', sets: [] }] });
  assert.throws(() => parseWorkoutFile(JSON.stringify(malformed)), /unknown exerciseId/, 'invalid later plans reject the whole file');
  const workbook = buildWorkoutWorkbook(notes);
  const zip = unzipSync(workbook);
  assert.ok(zip['xl/worksheets/sheet1.xml'] && zip['xl/worksheets/sheet2.xml']);
  const setsXml = strFromU8(zip['xl/worksheets/sheet2.xml']);
  assert.equal((setsXml.match(/<row /g) ?? []).length, notes.reduce((total, workout) => total + workout.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0), 0) + 1);
  assert.ok(setsXml.includes('descent &amp; pause &lt;1 sec&gt;'));
  assert.ok(strFromU8(unzipSync(buildWorkoutWorkbook([{ ...notes[0], name: '=1+1' }]))['xl/worksheets/sheet1.xml']).includes('<t xml:space="preserve">=1+1</t>'), 'names are text, never formulas');
  const font = readFileSync('node_modules/@expo-google-fonts/dm-sans/400Regular/DMSans_400Regular.ttf');
  const plansPdf = await buildWorkoutPdf(notes, font);
  assert.ok((await PDFDocument.load(plansPdf)).getPageCount() >= 2);
  const people = buildDemoPeople(new Date(2026, 11, 1));
  const a = people.find(person => person.id === 'a')!;
  const b = people.find(person => person.id === 'b')!;
  const overview = computeOverview(b.sessions.map((session) => ({ id: session.id, date: session.date, bodyweightKg: session.bodyweight, exercises: session.exercises.map((exercise) => ({ exerciseId: toBackendId(exercise.exId), sets: exercise.sets.map((set) => ({ kg: set.kg, reps: set.reps, warmup: false })) })) })), { sex: 'male', age: b.profile.age, heightCm: b.profile.height }, '2026-12-01');
  const progressPdf = await buildProgressPdf(b.profile, b.sessions, overview, font);
  assert.ok((await PDFDocument.load(progressPdf)).getPageCount() > 3, 'all history is paginated');
  const lockedPdf = await buildProgressPdf(a.profile, a.sessions, null, font);
  assert.ok((await PDFDocument.load(lockedPdf)).getPageCount() > 0);
  const dir = '/private/tmp/gymstreaks-exports-qa'; mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/workouts.xlsx`, workbook); writeFileSync(`${dir}/workouts.pdf`, plansPdf); writeFileSync(`${dir}/progress.pdf`, progressPdf); writeFileSync(`${dir}/locked-progress.pdf`, lockedPdf); writeFileSync(`${dir}/example.json`, JSON_EXAMPLE);
  console.log('JSON round-trip/rejection, fresh IDs, Excel cells/escaping, and paginated PDF checks passed.');
}
void main().catch((error) => { console.error(error); process.exit(1); });
