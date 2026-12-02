import { PDFDocument, PDFFont, PDFPage, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { fromBackendId, toBackendId } from '../lib/catalog';
import { getExercise, Workout } from '../data';
import { Profile, Session, longLabel, setsSummary } from '../progress';
import { formatScore, GROUP_LABELS, GROUPS, StrengthOverview } from '../strength';

// Hand control back to the app now and then, so screens stay responsive while a long report is built.
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const ink = rgb(0.06, 0.06, 0.05);
const muted = rgb(0.4, 0.4, 0.36);
const lime = rgb(0.82, 0.94, 0.35);

class Report {
  page!: PDFPage;
  y = 0;
  constructor(public doc: PDFDocument, public font: PDFFont, public title: string) { this.addPage(); }
  addPage() {
    this.page = this.doc.addPage([595.28, 841.89]); this.y = 760;
    this.page.drawText('GymStreaks', { x: 42, y: 806, size: 11, font: this.font, color: ink });
    this.page.drawLine({ start: { x: 42, y: 795 }, end: { x: 553, y: 795 }, color: lime, thickness: 3 });
    this.page.drawText(`${this.title}  |  ${this.doc.getPageCount()}`, { x: 42, y: 28, size: 8, font: this.font, color: muted });
  }
  space(amount = 8) { this.y -= amount; }
  // Text width from cached per-character widths (measured once at size 1). Measuring whole lines through the
  // font engine after every character made long reports very slow on phones.
  private widths = new Map<string, number>();
  private width(text: string, size: number) {
    let w = 0;
    for (const ch of text) {
      let cw = this.widths.get(ch);
      if (cw === undefined) {
        cw = this.font.widthOfTextAtSize(ch, 1);
        this.widths.set(ch, cw);
      }
      w += cw;
    }
    return w * size;
  }
  text(value: string, size = 10, color = ink) {
    const max = 505;
    const words = value.replace(/[\u0000-\u001F]/g, ' ').split(/\s+/).filter(Boolean);
    const space = this.width(' ', size);
    let line = '';
    let lineW = 0;
    const emit = () => {
      if (this.y < 56) this.addPage();
      this.page.drawText(line, { x: 42, y: this.y, size, font: this.font, color }); this.y -= size * 1.45; line = ''; lineW = 0;
    };
    for (const word of words) {
      const w = this.width(word, size);
      if (line && lineW + space + w > max) emit();
      if (w <= max) {
        line = line ? `${line} ${word}` : word;
        lineW += (lineW ? space : 0) + w;
        continue;
      }
      // A single word wider than the line: break it by characters.
      for (const ch of word) {
        const cw = this.width(ch, size);
        if (line && lineW + cw > max) emit();
        line += ch; lineW += cw;
      }
    }
    if (line) emit();
  }
  heading(value: string) { if (this.y < 110) this.addPage(); this.space(10); this.text(value, 15); this.space(3); }
}

async function report(title: string, fontBytes: Uint8Array) {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  const font = await doc.embedFont(fontBytes, { subset: true });
  doc.setTitle(`GymStreaks - ${title}`); doc.setCreator('GymStreaks');
  return new Report(doc, font, title);
}

export async function buildWorkoutPdf(workouts: Workout[], font: Uint8Array): Promise<Uint8Array> {
  const out = await report('Workout plans', font);
  out.text('Your workout plans', 25);
  out.text(`${workouts.length} plans | Weights in kilograms`, 10, muted);
  for (const [i, workout] of workouts.entries()) {
    if (i % 5 === 4) await breathe();
    out.heading(workout.name);
    out.text(`Focus: ${workout.focus.join(', ') || 'Full body'} | Auto rest: ${workout.autoRest ? 'On' : 'Off'}`, 9, muted);
    if (!workout.exercises.length) out.text('No exercises in this plan yet.', 10, muted);
    for (const exercise of workout.exercises) {
      out.space(5); out.text(getExercise(exercise.exId).name, 12);
      exercise.sets.forEach((set, i) => out.text(`Set ${i + 1}: ${set.kg} kg x ${set.reps} reps (${set.type})`, 10));
      if (exercise.notes) out.text(`Notes: ${exercise.notes}`, 9, muted);
    }
  }
  return out.doc.save();
}

export async function buildProgressPdf(profile: Profile, sessions: Session[], strength: StrengthOverview | null, font: Uint8Array): Promise<Uint8Array> {
  const out = await report('Progress report', font);
  out.text(`${profile.name}'s progress`, 25);
  out.text(`${sessions.length} workouts | ${profile.weight} kg | ${profile.height} cm`, 10, muted);
  out.heading('Strength overview');
  out.text(strength?.overall.score != null ? `Strength score: ${formatScore(strength.overall.score)} / 1000` : 'Strength graph locked - record a scored exercise in all four groups.', 14);
  for (const group of GROUPS) out.text(`${GROUP_LABELS[group]}: ${strength?.overall.categoryScores[group] != null ? formatScore(strength.overall.categoryScores[group]!) : 'Not recorded'}`, 10);
  const points = (strength?.history ?? []).filter((point): point is typeof point & { score: number } => point.score !== null);
  if (points.length) {
    out.heading('Strength over time');
    if (out.y < 250) out.addPage();
    const x0 = 62; const w = 465; const h = 130; const y0 = out.y - h - 15;
    const lo = Math.floor(Math.min(...points.map((p) => p.score)) / 50) * 50;
    const hi = Math.max(lo + 50, Math.ceil(Math.max(...points.map((p) => p.score)) / 50) * 50);
    for (let i = 0; i < 3; i++) {
      const y = y0 + i * h / 2;
      out.page.drawLine({ start: { x: x0, y }, end: { x: x0 + w, y }, color: rgb(0.86, 0.86, 0.82), thickness: 0.5 });
      out.page.drawText(String(Math.round(lo + i * (hi - lo) / 2)), { x: 30, y: y - 3, size: 8, font: out.font, color: muted });
    }
    const x = (i: number) => x0 + (points.length === 1 ? 0.5 : i / (points.length - 1)) * w;
    const y = (score: number) => y0 + (score - lo) / (hi - lo) * h;
    points.forEach((point, i) => { if (i) out.page.drawLine({ start: { x: x(i - 1), y: y(points[i - 1].score) }, end: { x: x(i), y: y(point.score) }, color: rgb(0.48, 0.68, 0.12), thickness: 1.8 }); });
    out.y = y0 - 18; out.text(`${longLabel(points[0].date)} - ${longLabel(points[points.length - 1].date)}`, 9, muted);
  }
  out.heading('Exercise scores');
  for (const exercise of strength?.exercises ?? []) out.text(`${getExerciseForBackend(exercise.exerciseId)}: ${formatScore(exercise.score)} | ${exercise.sessions} sessions | Last ${longLabel(exercise.lastDate)}`, 10);
  out.heading('Workout history');
  for (const [i, session] of sessions.entries()) {
    if (i % 15 === 14) await breathe();
    out.heading(`${longLabel(session.date)} - ${session.name}`);
    out.text(`${session.minutes} min | Bodyweight ${session.bodyweight} kg | Height ${session.height} cm`, 9, muted);
    for (const exercise of session.exercises) {
      const score = strength?.sessionScores[session.id]?.[toBackendId(exercise.exId)];
      out.text(`${getExercise(exercise.exId).name} | ${setsSummary(exercise)}${score != null ? ` | Score ${formatScore(score)}` : ''}`, 10);
    }
  }
  out.space(); out.text('Strength benchmarks are experimental performance indices, not medical assessments.', 9, muted);
  return out.doc.save();
}

const getExerciseForBackend = (id: string) => getExercise(fromBackendId(id)).name;
