// Fun "that's like lifting…" line for the workout summary card: compares the total weight lifted with everyday
// (and not so everyday) things. A different object/phrase can come up each workout; `seed` keeps one card stable.
export type WeightThing = { one: string; many: string; kg: number; emoji: string };

// Rough typical weights (kg).
export const THINGS: WeightThing[] = [
  { one: 'house cat', many: 'house cats', kg: 4.5, emoji: '🐈' },
  { one: 'Labrador', many: 'Labradors', kg: 30, emoji: '🐕' },
  { one: 'baby elephant', many: 'baby elephants', kg: 100, emoji: '🐘' },
  { one: 'giant panda', many: 'giant pandas', kg: 110, emoji: '🐼' },
  { one: 'lion', many: 'lions', kg: 190, emoji: '🦁' },
  { one: 'motorbike', many: 'motorbikes', kg: 200, emoji: '🏍️' },
  { one: 'grizzly bear', many: 'grizzly bears', kg: 300, emoji: '🐻' },
  { one: 'grand piano', many: 'grand pianos', kg: 450, emoji: '🎹' },
  { one: 'horse', many: 'horses', kg: 550, emoji: '🐎' },
  { one: 'cow', many: 'cows', kg: 700, emoji: '🐄' },
  { one: 'small car', many: 'small cars', kg: 1200, emoji: '🚗' },
  { one: 'hippo', many: 'hippos', kg: 1800, emoji: '🦛' },
  { one: 'rhino', many: 'rhinos', kg: 2300, emoji: '🦏' },
  { one: 'pickup truck', many: 'pickup trucks', kg: 2700, emoji: '🛻' },
  { one: 'African elephant', many: 'African elephants', kg: 6000, emoji: '🐘' },
  { one: 'T. rex', many: 'T. rexes', kg: 8000, emoji: '🦖' },
  { one: 'school bus', many: 'school buses', kg: 12000, emoji: '🚌' },
];

const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

export function compareWeight(totalKg: number, seed = Math.random()): { emoji: string; text: string } | null {
  if (!(totalKg >= 10)) return null; // nothing fun to say about bodyweight-only sessions
  // Things that fit about 0.8–6 times, so the number reads naturally.
  const fits = THINGS.filter((t) => totalKg / t.kg >= 0.8 && totalKg / t.kg <= 6);
  const pool = fits.length ? fits : [totalKg < THINGS[0].kg ? THINGS[0] : THINGS[THINGS.length - 1]];
  const thing = pool[Math.floor(Math.abs(seed) * pool.length) % pool.length];
  const ratio = totalKg / thing.kg;
  const pick = <T,>(list: T[]) => list[Math.floor(Math.abs(seed) * 7919) % list.length];
  if (ratio < 0.95) return { emoji: thing.emoji, text: `Almost lifted ${article(thing.one)} ${thing.one}. Next time!` };
  if (ratio < 1.15) return { emoji: thing.emoji, text: pick([`That’s ${article(thing.one)} ${thing.one}. Lifted.`, `Basically lifted ${article(thing.one)} ${thing.one} today`]) };
  const n = ratio >= 10 ? Math.round(ratio) : Math.round(ratio * 10) / 10;
  const count = Number.isInteger(n) ? String(n) : n.toFixed(1);
  return {
    emoji: thing.emoji,
    text: pick([`That’s like lifting ${count} ${thing.many}`, `Moved the weight of ${count} ${thing.many} 💪`, `${count} ${thing.many}. No big deal.`]),
  };
}
