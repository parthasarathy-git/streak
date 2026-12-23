/** A calendar date on the user's phone, 'YYYY-MM-DD'. No time, no zone. */
export type LocalDate = string;

/** 0 = Sunday … 6 = Saturday, same as Date#getDay. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** A point in time as the phone saw it. */
export interface Moment {
  /** Milliseconds since epoch, UTC. */
  utc: number;
  /** The phone's calendar date at that moment. */
  localDate: LocalDate;
  /** Minutes east of UTC (India = 330, New York = -300). Note: the opposite sign of Date#getTimezoneOffset. */
  tzOffsetMin: number;
}

export interface HabitEvent extends Moment {
  id: string;
  habitId: string;
  kind: 'checkin' | 'slip';
  /**
   * True when the user logged it for an earlier date. For a backdated check-in,
   * `localDate` is the day it counts for and `utc`/`tzOffsetMin` describe when it was logged.
   * For a slip, `utc` is always when the slip happened.
   */
  backdated: boolean;
}

export type BuildTarget = { kind: 'daily' } | { kind: 'weekly'; timesPerWeek: number };

export interface BuildHabit {
  id: string;
  type: 'build';
  createdLocalDate: LocalDate;
  target: BuildTarget;
}

export interface QuitHabit {
  id: string;
  type: 'quit';
  /** When the user started quitting, UTC ms. */
  startUtc: number;
  /** When it was archived, UTC ms: its clock stands still at this moment. Null or absent while active. */
  archivedUtc?: number | null;
}

export type Habit = BuildHabit | QuitHabit;

export interface BuildStats {
  /** 'day' for daily habits, 'week' for weekly ones: the unit of current and best. */
  unit: 'day' | 'week';
  current: number;
  best: number;
  /** Distinct days with a check-in, ever. */
  totalDays: number;
  doneToday: boolean;
  /** Weekly habits only: distinct check-in days in the current week. */
  thisWeekCount?: number;
}

export interface QuitStats {
  currentMs: number;
  currentDays: number;
  /** Longest run between slips, including the current one. */
  bestMs: number;
  bestDays: number;
  /** Full 24-hour clean periods across all runs. */
  totalDays: number;
  slipCount: number;
}

export type ValidationResult = { ok: true } | { ok: false; reason: 'invalid' | 'future' | 'before-start' | 'too-old' };
