// Run with: npx tsx src/lib/liveClock.test.ts
// The live workout clock pauses 15 minutes after the app is left.
import { activeSeconds, awayText, PAUSE_AFTER_MS, pausedFor, resume } from './liveClock';

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = got === want;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: got ${got}, want ${want}`);
};
const MIN = 60000;
const t0 = 1_800_000_000_000;

eq('away 10 min: no pause', pausedFor(t0, t0 + 10 * MIN), 0);
eq('away exactly 15 min: no pause', pausedFor(t0, t0 + PAUSE_AFTER_MS), 0);
eq('away 1 h: 45 min paused', pausedFor(t0, t0 + 60 * MIN), 45 * MIN);

// Started 30 min before leaving, away 2 h: the clock shows 45 min (30 + the first 15 away).
const r = resume({ startedAt: t0 - 30 * MIN, seenAt: t0 }, t0 + 120 * MIN);
eq('resume moves the start by the pause', r.startedAt, t0 - 30 * MIN + 105 * MIN);
eq('active time after resuming', Math.round((t0 + 120 * MIN - r.startedAt) / MIN), 45);
eq('resume reports the pause', r.paused, 105 * MIN);

// Left running overnight: active time stops 15 min after the app was last seen.
eq('active seconds left overnight', activeSeconds({ startedAt: t0 - 40 * MIN, seenAt: t0 }, t0 + 14 * 3600 * 1000), 55 * 60);
eq('active seconds while open', activeSeconds({ startedAt: t0 - 40 * MIN, seenAt: t0 }, t0 + 5 * MIN), 45 * 60);

eq('away text minutes', awayText(25 * MIN), '25 min');
eq('away text hours', awayText(80 * MIN), '1 h 20 min');
eq('away text whole hours', awayText(120 * MIN), '2 h');

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log('Live clock: 15-minute pause, resume, overnight active time passed');
