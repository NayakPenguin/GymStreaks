// Local preview fixtures only. These never load or write an account's Supabase data.
import { isoDate, Profile, seedProfile, Session } from './progress';

export type DemoPersonId = 'a' | 'b' | 'c' | 'd';
export type DemoPerson = {
  id: DemoPersonId;
  name: string;
  description: string;
  expectation: string;
  profile: Profile;
  sessions: Session[];
};

const dayBefore = (date: Date, days: number) => {
  const out = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  out.setDate(out.getDate() - days);
  return out;
};
const lifts = [
  { name: 'Chest Day', workoutId: 'push', exercises: [['bench', 45], ['incline-db-press', 16]] as const },
  { name: 'Back Day', workoutId: 'pull', exercises: [['lat-pulldown', 43], ['barbell-row', 45]] as const },
  { name: 'Arms & Shoulders Day', workoutId: 'push', exercises: [['ohp', 30], ['barbell-curl', 20]] as const },
  { name: 'Leg Day', workoutId: 'legs', exercises: [['squat', 60], ['rdl', 55]] as const },
];

// A year with an early climb, a plateau, a setback and a gradual recovery.
const recoveryCurve = (t: number) => {
  if (t < 0.3) return 0.75 + 2 * t;
  if (t < 0.48) return 1.35 + 0.025 * Math.sin(t * 70);
  if (t < 0.62) return 1.35 - ((t - 0.48) / 0.14) * 0.5;
  return 0.85 + ((t - 0.62) / 0.38) * 0.35;
};

export function buildDemoPeople(today = new Date()): DemoPerson[] {
  const definitions = [
    { id: 'a', name: 'Person A', description: '2 workouts · chest + back only', expectation: 'Locked graph · Arms and Legs still needed', weight: 72, height: 173, age: 23 },
    { id: 'b', name: 'Person B', description: '3 months · all four groups', expectation: 'A steady climb with a shorter history', weight: 65, height: 168, age: 28 },
    { id: 'c', name: 'Person C', description: '1 year · all four groups', expectation: 'Today completed · open Home to view and share the summary', weight: 80, height: 182, age: 32 },
    { id: 'd', name: 'Person D', description: '1 year · all four groups', expectation: 'Gains, a plateau, a setback and recovery', weight: 70, height: 175, age: 26 },
  ] as const;

  return definitions.map((person) => {
    const profile: Profile = { ...seedProfile, name: person.name, handle: `demo${person.id}`, weight: person.weight, height: person.height, age: person.age, experience: person.id === 'a' ? 'Beginner' : 'Intermediate', tagline: person.expectation };
    const start = dayBefore(today, 0);
    if (person.id === 'a') start.setDate(start.getDate() - 2);
    else if (person.id === 'b') start.setMonth(start.getMonth() - 3);
    else start.setFullYear(start.getFullYear() - 1);
    const end = dayBefore(today, 1);
    const span = Math.max(1, end.getTime() - start.getTime());
    const sessions: Session[] = [];
    let day = 0;
    for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1), day++) {
      const slot = person.id === 'a' ? day : [0, 2, 4, 5].indexOf(day % 7);
      if (slot < 0 || slot >= lifts.length) continue;
      const lift = lifts[slot];
      const t = (date.getTime() - start.getTime()) / span;
      const factor = person.id === 'a' ? 0.7 : person.id === 'd' ? recoveryCurve(t) : person.id === 'c' ? 0.65 + 0.9 * t : 0.7 + 0.5 * t;
      const exercises = (person.id === 'a' ? lift.exercises.slice(0, 1) : lift.exercises).map(([exId, anchor]) => ({
        exId,
        // Small plate steps give realistic, deterministic progress. Every working set qualifies for scoring.
        sets: Array.from({ length: 3 }, () => ({ kg: Math.round(anchor * factor * 2) / 2, reps: 8, type: 'normal' as const })),
      }));
      sessions.push({ id: `demo-${person.id}-${isoDate(date)}`, date: isoDate(date), workoutId: lift.workoutId, name: lift.name, minutes: 35 + slot * 5, bodyweight: profile.weight, height: profile.height, exercises });
    }
    if (person.id === 'c') {
      sessions.push({id: 'demo-c-today', date: isoDate(today), workoutId: 'push', name: 'Push Day', minutes: 82, bodyweight: profile.weight, height: profile.height,
        exercises: [{exId: 'bench', sets: [{type: 'normal', kg: 42.5, reps: 9}, {type: 'normal', kg: 42.5, reps: 9}, {type: 'normal', kg: 60, reps: 11}]}]});
    }
    return { ...person, profile, sessions: sessions.reverse() };
  });
}
