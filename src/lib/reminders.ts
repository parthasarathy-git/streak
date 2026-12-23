import type { Settings, StoredBuildHabit } from './db';
import { addDays, startOfWeek } from './streak/dates';
import type { BuildStats, LocalDate, Moment, Weekday } from './streak/types';

/** A build habit with its stats as of now. Quit habits never get reminders. */
export interface ReminderItem {
  habit: StoredBuildHabit;
  stats: BuildStats;
}

export interface PlannedReminder {
  /** Stable per reminder and day, e.g. "daily-2026-12-23" or "habit-<id>-2026-12-23". */
  id: string;
  at: Date;
  title: string;
  body: string;
}

/** How far ahead reminders are scheduled. Opening the app or changing anything rebuilds the plan. */
export const PLAN_DAYS = 14;
const TITLE = 'Streak';

/** That day at `minutes` after midnight, on the phone's own clock (so daylight saving is handled). */
function localTime(date: LocalDate, minutes: number): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
}

/**
 * Whether a habit still needs a check-in on `date`. Only today is known for sure: a done day
 * or a met weekly target. Later days are assumed open, except that a weekly target met this
 * week stays met until the week ends.
 */
function isLeft({ habit, stats }: ReminderItem, date: LocalDate, today: LocalDate, weekStartsOn: Weekday): boolean {
  const target = habit.target;
  const weekMet = target.kind === 'weekly' && (stats.thisWeekCount ?? 0) >= target.timesPerWeek;
  if (weekMet && startOfWeek(date, weekStartsOn) === startOfWeek(today, weekStartsOn)) return false;
  return date !== today || !stats.doneToday;
}

function namesLeft(names: string[]): string {
  if (names.length === 1) return `${names[0]} is left today`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are left today`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more are left today`;
}

/**
 * Every reminder to schedule for the next `days` days, in time order. The daily reminder fires
 * only while something is left; a habit's own reminder only while that habit isn't done.
 * Notifications show no habit names unless `settings.showNames` is on.
 */
export function planReminders(
  items: ReminderItem[],
  settings: Pick<Settings, 'dailyReminderMinutes' | 'showNames'>,
  now: Moment,
  weekStartsOn: Weekday,
  days = PLAN_DAYS,
): PlannedReminder[] {
  const active = items.filter((i) => i.habit.type === 'build' && i.habit.archivedUtc === null);
  const today = now.localDate;
  const plan: PlannedReminder[] = [];

  for (let d = 0; d < days; d++) {
    const date = addDays(today, d);
    const left = active.filter((i) => isLeft(i, date, today, weekStartsOn));

    const daily = settings.dailyReminderMinutes;
    if (daily !== null && left.length > 0) {
      const at = localTime(date, daily);
      if (at.getTime() > now.utc) {
        const body = settings.showNames
          ? namesLeft(left.map((i) => i.habit.name))
          : `${left.length} ${left.length === 1 ? 'habit' : 'habits'} left today`;
        plan.push({ id: `daily-${date}`, at, title: TITLE, body });
      }
    }

    for (const { habit } of left) {
      if (habit.reminderMinutes === null) continue;
      const at = localTime(date, habit.reminderMinutes);
      if (at.getTime() <= now.utc) continue;
      const body = settings.showNames ? `${habit.name} · time to check in` : 'Time for a check-in';
      plan.push({ id: `habit-${habit.id}-${date}`, at, title: TITLE, body });
    }
  }

  return plan.sort((a, b) => a.at.getTime() - b.at.getTime());
}
