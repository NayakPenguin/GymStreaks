// Workout plan names: each plan gets its own name ("Push Day", "Push Day 2"…), compared ignoring case and spaces.
const key = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

export const DEFAULT_WORKOUT_NAME = 'New Workout';
export const isDefaultName = (name: string) => /^new workout( \d+)?$/i.test(name.trim());
export const nameTaken = (name: string, others: string[]) => !!name.trim() && others.some((o) => key(o) === key(name));

// The name itself if it's free, otherwise the next free "Name 2", "Name 3"…
export function uniqueName(name: string, others: string[]): string {
  const base = name.trim().replace(/\s+\d+$/, '') || 'Workout';
  if (!nameTaken(name, others)) return name.trim();
  for (let n = 2; ; n++) if (!nameTaken(`${base} ${n}`, others)) return `${base} ${n}`;
}

// Gives later duplicates their own number (for plans saved with a clashing name, e.g. the app closed mid-edit).
// Returns only the plans whose name changed.
export function dedupeNames<T extends { id: string; name: string }>(plans: T[]): T[] {
  const seen: string[] = [];
  const changed: T[] = [];
  for (const p of plans) {
    const name = uniqueName(p.name || 'Workout', seen);
    seen.push(name);
    if (name !== p.name.trim()) changed.push({ ...p, name });
  }
  return changed;
}
