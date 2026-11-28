// Sample data so the front end works before there is a backend.

export type DayStatus = 'workout' | 'rest' | 'skipped' | 'none';

export type SetEntry = {
  id: string;
  previous: string; // e.g. "80kg × 9", or "—" for a new set
  kg: string;
  reps: string;
  done: boolean;
};

export type Exercise = {
  id: string;
  name: string;
  target: string;
  sets: SetEntry[];
};

export type WorkoutTemplate = {
  id: string;
  name: string;
  focus: string[];
  exercises: { name: string; target: string; previous: [number, number][] }[];
};

// Totals before today. Today's log is added on top in App.tsx.
export const baseStats = {
  workoutDays: 43,
  restDays: 38,
  skipped: 8,
  since: '3 Sept 2026',
};

// Status of earlier days this week, Mon → Sun. Today and later days are ignored.
export const seedWeek: DayStatus[] = ['workout', 'workout', 'rest', 'workout', 'rest', 'none', 'none'];

export const templates: WorkoutTemplate[] = [
  {
    id: 'push',
    name: 'Push Day',
    focus: ['Chest', 'Shoulders', 'Triceps'],
    exercises: [
      { name: 'Barbell Bench Press', target: '3 sets × 8–10 reps', previous: [[80, 9], [80, 8], [75, 10]] },
      { name: 'Incline Dumbbell Press', target: '3 sets × 10–12 reps', previous: [[30, 11], [30, 10], [28, 12]] },
      { name: 'Overhead Press', target: '3 sets × 8–10 reps', previous: [[50, 9], [50, 8], [45, 10]] },
      { name: 'Cable Lateral Raise', target: '3 sets × 12–15 reps', previous: [[10, 15], [10, 14], [8, 15]] },
    ],
  },
  {
    id: 'pull',
    name: 'Pull Day',
    focus: ['Back', 'Rear Delts', 'Biceps'],
    exercises: [
      { name: 'Lat Pulldown', target: '3 sets × 8–10 reps', previous: [[60, 10], [60, 9], [55, 10]] },
      { name: 'Barbell Row', target: '3 sets × 8–10 reps', previous: [[70, 8], [70, 8], [65, 10]] },
      { name: 'Face Pull', target: '3 sets × 12–15 reps', previous: [[20, 15], [20, 14], [20, 12]] },
      { name: 'Barbell Curl', target: '3 sets × 10–12 reps', previous: [[30, 12], [30, 10], [25, 12]] },
    ],
  },
  {
    id: 'legs',
    name: 'Leg Day',
    focus: ['Quads', 'Hamstrings', 'Calves'],
    exercises: [
      { name: 'Back Squat', target: '3 sets × 6–8 reps', previous: [[100, 8], [100, 7], [95, 8]] },
      { name: 'Romanian Deadlift', target: '3 sets × 8–10 reps', previous: [[80, 10], [80, 9], [80, 8]] },
      { name: 'Standing Calf Raise', target: '3 sets × 12–15 reps', previous: [[60, 15], [60, 14], [60, 12]] },
    ],
  },
  {
    id: 'posterior',
    name: 'Back & Posterior',
    focus: ['Deadlift', 'Upper Back', 'Core'],
    exercises: [
      { name: 'Conventional Deadlift', target: '3 sets × 4–6 reps', previous: [[140, 5], [140, 5], [130, 6]] },
      { name: 'Chest-Supported Row', target: '3 sets × 10–12 reps', previous: [[25, 12], [25, 11], [25, 10]] },
    ],
  },
  {
    id: 'cardio',
    name: 'Cardio & Conditioning',
    focus: ['Zone 2', 'Sled', 'Core'],
    exercises: [
      { name: 'Sled Push (20 m lengths)', target: '4 rounds', previous: [[80, 4], [80, 4], [80, 4]] },
      { name: 'Hanging Leg Raise', target: '3 sets × 10–15 reps', previous: [[0, 12], [0, 12], [0, 10]] },
    ],
  },
];

let counter = 0;
export const uid = () => `${Date.now().toString(36)}-${(counter++).toString(36)}`;

// Turns a template into editable exercises, pre-filled with last session's numbers.
export function buildSession(t: WorkoutTemplate): Exercise[] {
  return t.exercises.map((e) => ({
    id: uid(),
    name: e.name,
    target: e.target,
    sets: e.previous.map(([kg, reps]) => ({
      id: uid(),
      previous: `${kg}kg × ${reps}`,
      kg: String(kg),
      reps: String(reps),
      done: false,
    })),
  }));
}

export const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];

// Index of today in a Monday-first week, plus a label like "23 – 29 Nov".
export function currentWeek(now = new Date()) {
  const todayIndex = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIndex);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const label =
    monday.getMonth() === sunday.getMonth()
      ? `${monday.getDate()} – ${sunday.getDate()} ${MONTHS[sunday.getMonth()]}`
      : `${monday.getDate()} ${MONTHS[monday.getMonth()]} – ${sunday.getDate()} ${MONTHS[sunday.getMonth()]}`;
  return { todayIndex, label };
}
