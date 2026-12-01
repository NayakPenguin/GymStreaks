export type CalendarMode = 'week' | 'month';
const dateOf = (iso: string) => new Date(`${iso}T12:00:00`);
export const calendarISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function calendarRange(anchor: string, mode: CalendarMode) {
  const start = dateOf(anchor);
  if (mode === 'month') start.setDate(1);
  else start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const end = new Date(start);
  if (mode === 'month') end.setMonth(end.getMonth() + 1, 0);
  else end.setDate(end.getDate() + 6);
  const days: string[] = [];
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) days.push(calendarISO(d));
  const format = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return { start: calendarISO(start), end: calendarISO(end), days, offset: (start.getDay() + 6) % 7,
    label: mode === 'month' ? start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : `${format(start)} – ${format(end)}, ${end.getFullYear()}` };
}
export function moveCalendar(anchor: string, mode: CalendarMode, direction: number) {
  const date = dateOf(anchor);
  if (mode === 'month') { date.setDate(1); date.setMonth(date.getMonth() + direction); }
  else date.setDate(date.getDate() + direction * 7);
  return calendarISO(date);
}
