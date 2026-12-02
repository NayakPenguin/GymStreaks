// Run: npx tsx src/lib/weightCompare.test.ts
import { equal, ok } from 'node:assert';
import { compareWeight } from './weightCompare';

equal(compareWeight(0), null);
equal(compareWeight(5), null);
for (const kg of [12, 95, 480, 1425, 3300, 9000, 25000, 400000]) {
  for (const seed of [0, 0.3, 0.71, 0.999]) {
    const c = compareWeight(kg, seed)!;
    ok(c && c.text.length > 8 && c.emoji, `${kg} ${seed}`);
    ok(!/NaN|undefined|Infinity/.test(c.text), c.text);
  }
}
// Stable for the same seed; around a small car's weight it can say "small car".
equal(compareWeight(1425, 0.42)?.text, compareWeight(1425, 0.42)?.text);
console.log('Weight comparison: no line for tiny totals, sensible text across 12 kg – 400 t, stable per seed passed.');
