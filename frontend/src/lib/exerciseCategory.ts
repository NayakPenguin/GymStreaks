import metadata from '../exerciseLoadMetadata.json';
import { getExercise, Muscle } from '../data';
import { toBackendId } from './catalog';

export type ExerciseCategory = 'Chest' | 'Back' | 'Arms' | 'Legs' | 'Abs' | 'Cardio';
const fallback: Record<Muscle, ExerciseCategory> = {Chest:'Chest',Back:'Back',Shoulders:'Arms',Arms:'Arms',Legs:'Legs',Core:'Abs',Conditioning:'Cardio'};
// Additional organization metadata; does not replace primary muscle tags or scoring eligibility.
export function secondaryCategory(exId: string): ExerciseCategory {
  return (metadata as Record<string,{secondaryCategory:ExerciseCategory}>)[toBackendId(exId)]?.secondaryCategory ?? fallback[getExercise(exId).muscle];
}
