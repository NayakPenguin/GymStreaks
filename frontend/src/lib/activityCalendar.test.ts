import { deepStrictEqual, equal } from 'node:assert';
import { calendarRange, moveCalendar } from './activityCalendar';

// Monday-first weeks, even across month/year boundaries.
const week = calendarRange('2026-12-01', 'week');
equal(week.start, '2026-11-30');
equal(week.end, '2026-12-06');
equal(week.days.length, 7);
equal(calendarRange('2027-01-01', 'week').start, '2026-12-28');
equal(calendarRange('2026-11-29', 'week').end, '2026-11-29');
// Leap years and Monday-first padding for month grids.
equal(calendarRange('2024-02-15', 'month').days.length, 29);
equal(calendarRange('2026-02-15', 'month').days.length, 28);
equal(calendarRange('2026-11-23', 'month').offset, 6);
// Navigate from month-end without overflowing/skipping February.
equal(moveCalendar('2026-01-31', 'month', 1), '2026-02-01');
equal(moveCalendar('2026-12-31', 'month', 1), '2027-01-01');
equal(moveCalendar('2026-01-01', 'month', -1), '2025-12-01');
equal(moveCalendar('2026-12-01', 'week', -1), '2026-11-24');
deepStrictEqual(calendarRange('2026-12-01', 'month').days.slice(0, 2), ['2026-12-01', '2026-12-02']);
console.log('Activity calendar: 12 boundary and navigation checks passed.');
