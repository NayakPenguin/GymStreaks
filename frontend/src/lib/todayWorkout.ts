import { Workout } from '../data';
import { Session } from '../progress';

// Explicit choice wins; otherwise rotate saved plans after the latest completed workout.
export function todayWorkoutId(workouts: Workout[], sessions: Session[], today: string, selectedId: string | null): string | null {
  const completed = sessions.find(session => session.date === today);
  if (completed) return workouts.some(w => w.id === completed.workoutId) ? completed.workoutId : null;
  if (selectedId && workouts.some(w => w.id === selectedId)) return selectedId;
  const previous = [...sessions].filter(session => session.date < today).sort((a,b) => b.date.localeCompare(a.date))[0];
  if (!previous || !workouts.length) return null;
  const index = workouts.findIndex(w => w.id === previous.workoutId);
  return index < 0 ? null : workouts[(index + 1) % workouts.length].id;
}
