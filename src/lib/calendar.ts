import { addDays, diffDays, startOfWeek } from './streak/dates';
import type { BuildHabit, HabitEvent, LocalDate, Moment, Weekday } from './streak/types';
import { validateCheckInDate } from './streak/validate';

export interface DayCell {
  date: LocalDate;
  dayOfMonth: number;
  done: boolean;
  isToday: boolean;
  isFuture: boolean;
  /** Before the habit existed: shown faded. */
  beforeStart: boolean;
  /** Empty and allowed: today, or a past day inside the backdating window. */
  canCheckIn: boolean;
  /** Done and still inside the 7-day window, so the check-in can be removed. */
  canUncheck: boolean;
}

/** A calendar month; `month` is 1–12. */
export interface YearMonth {
  year: number;
  month: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function shiftMonth({ year, month }: YearMonth, by: number): YearMonth {
  const index = year * 12 + (month - 1) + by;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export const monthOf = (date: LocalDate): YearMonth => ({ year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) });

/**
 * A month as rows of 7 days starting on the locale's first weekday. Days outside the month
 * are null, so the grid lines up with the weekday labels.
 */
export function monthCells(
  habit: BuildHabit,
  events: HabitEvent[],
  now: Moment,
  weekStartsOn: Weekday,
  { year, month }: YearMonth,
): (DayCell | null)[][] {
  const first = `${year}-${pad(month)}-01`;
  const next = shiftMonth({ year, month }, 1);
  const last = addDays(`${next.year}-${pad(next.month)}-01`, -1);
  const doneDates = new Set(events.filter((e) => e.kind === 'checkin').map((e) => e.localDate));

  const weeks: (DayCell | null)[][] = [];
  for (let weekStart = startOfWeek(first, weekStartsOn); diffDays(weekStart, last) >= 0; weekStart = addDays(weekStart, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => {
        const date = addDays(weekStart, i);
        if (date.slice(0, 7) !== first.slice(0, 7)) return null;
        const done = doneDates.has(date);
        const inWindow = validateCheckInDate(date, now, habit.createdLocalDate).ok;
        return {
          date,
          dayOfMonth: Number(date.slice(8, 10)),
          done,
          isToday: date === now.localDate,
          isFuture: diffDays(now.localDate, date) > 0,
          beforeStart: diffDays(habit.createdLocalDate, date) < 0,
          canCheckIn: !done && inWindow,
          canUncheck: done && inWindow,
        };
      }),
    );
  }
  return weeks;
}
