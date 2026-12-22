import type { LocalDate, Moment, Weekday } from './types';

const DAY_MS = 86_400_000;
const LOCAL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Local dates are handled as day numbers (days since 1970-01-01) computed with UTC math,
 * so daylight saving time can never shift them.
 */
function toDayNumber(date: LocalDate): number {
  const m = LOCAL_DATE_RE.exec(date);
  if (!m) throw new Error(`Invalid local date: ${date}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS;
}

function fromDayNumber(day: number): LocalDate {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export function isValidLocalDate(date: string): boolean {
  if (!LOCAL_DATE_RE.test(date)) return false;
  return fromDayNumber(toDayNumber(date)) === date;
}

/** The calendar date at `utc` for a phone whose clock is `tzOffsetMin` minutes east of UTC. */
export function toLocalDate(utc: number, tzOffsetMin: number): LocalDate {
  return new Date(utc + tzOffsetMin * 60_000).toISOString().slice(0, 10);
}

/** Capture "now" (or any Date) from the phone's own clock and time zone. */
export function captureMoment(date: Date = new Date()): Moment {
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    utc: date.getTime(),
    localDate: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    tzOffsetMin: -date.getTimezoneOffset(),
  };
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromDayNumber(toDayNumber(date) + days);
}

/** Whole days from `a` to `b` (positive when b is later). */
export function diffDays(a: LocalDate, b: LocalDate): number {
  return toDayNumber(b) - toDayNumber(a);
}

export function weekday(date: LocalDate): Weekday {
  // Day 0 (1970-01-01) was a Thursday.
  return (((toDayNumber(date) + 4) % 7) + 7) % 7 as Weekday;
}

export function startOfWeek(date: LocalDate, weekStartsOn: Weekday): LocalDate {
  return addDays(date, -((weekday(date) - weekStartsOn + 7) % 7));
}
