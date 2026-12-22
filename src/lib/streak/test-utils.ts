import type { HabitEvent, LocalDate, Moment } from './types';

let nextId = 1;

/** Build a Moment from a wall-clock time in a given time zone (offset in minutes east of UTC). */
export function at(localDate: LocalDate, time = '12:00', tzOffsetMin = 0): Moment {
  const [y, m, d] = localDate.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const utc = Date.UTC(y, m - 1, d, hh, mm) - tzOffsetMin * 60_000;
  return { utc, localDate, tzOffsetMin };
}

/** A check-in made live (not backdated) at the given wall-clock time. */
export function checkIn(localDate: LocalDate, time = '12:00', tzOffsetMin = 0): HabitEvent {
  return { id: String(nextId++), habitId: 'h', kind: 'checkin', backdated: false, ...at(localDate, time, tzOffsetMin) };
}

/** A check-in for `forDate`, logged later at `loggedAt`. */
export function backdatedCheckIn(forDate: LocalDate, loggedAt: Moment): HabitEvent {
  return {
    id: String(nextId++),
    habitId: 'h',
    kind: 'checkin',
    backdated: true,
    utc: loggedAt.utc,
    tzOffsetMin: loggedAt.tzOffsetMin,
    localDate: forDate,
  };
}

/** A slip at the given wall-clock time. */
export function slip(localDate: LocalDate, time = '12:00', tzOffsetMin = 0): HabitEvent {
  return { id: String(nextId++), habitId: 'h', kind: 'slip', backdated: false, ...at(localDate, time, tzOffsetMin) };
}

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
