import { addDays, diffDays, startOfWeek } from './dates';
import type { BuildHabit, BuildStats, HabitEvent, LocalDate, Moment, Weekday } from './types';

export interface BuildOptions {
  /** First day of the week from the phone's locale. Defaults to Monday. */
  weekStartsOn?: Weekday;
}

/** Eastward time zone jump big enough to make a whole calendar date disappear (date line). */
const DATE_LINE_MIN_JUMP_MIN = 12 * 60;
/** Two moments this close in real time can't have a fully lived day between them. */
const DATE_LINE_MAX_ELAPSED_MS = 48 * 3_600_000;

export function buildStats(habit: BuildHabit, events: HabitEvent[], now: Moment, options: BuildOptions = {}): BuildStats {
  const checkIns = events.filter((e) => e.kind === 'checkin');
  const dates = [...new Set(checkIns.map((e) => e.localDate))].sort();
  const doneToday = dates.includes(now.localDate);

  if (habit.target.kind === 'daily') {
    return { unit: 'day', ...dailyStreaks(dates, checkIns, now), totalDays: dates.length, doneToday };
  }
  const weekStartsOn = options.weekStartsOn ?? 1;
  return {
    unit: 'week',
    ...weeklyStreaks(dates, habit.target.timesPerWeek, now, weekStartsOn),
    totalDays: dates.length,
    doneToday,
    thisWeekCount: dates.filter((d) => startOfWeek(d, weekStartsOn) === startOfWeek(now.localDate, weekStartsOn)).length,
  };
}

// ---------- daily ----------

function dailyStreaks(dates: LocalDate[], checkIns: HabitEvent[], now: Moment): { current: number; best: number } {
  if (dates.length === 0) return { current: 0, best: 0 };

  // Real-time moments (not backdated) per date: the only reliable evidence of where the user was.
  const live = new Map<LocalDate, HabitEvent[]>();
  for (const e of checkIns) {
    if (e.backdated) continue;
    live.set(e.localDate, [...(live.get(e.localDate) ?? []), e]);
  }
  const lastLive = (d: LocalDate) => live.get(d)?.reduce((a, b) => (b.utc > a.utc ? b : a));
  const firstLive = (d: LocalDate) => live.get(d)?.reduce((a, b) => (b.utc < a.utc ? b : a));

  const connected = (a: LocalDate, b: LocalDate, bMoment: Moment | undefined): boolean => {
    const gap = diffDays(a, b);
    if (gap <= 1) return true;
    return gap === 2 && skippedByDateLine(lastLive(a), bMoment);
  };

  let best = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    run = connected(dates[i - 1], dates[i], firstLive(dates[i])) ? run + 1 : 1;
    best = Math.max(best, run);
  }

  // `run` is now the run ending at the latest check-in. It is current if that check-in
  // was today or yesterday (today isn't over yet), or yesterday was skipped by the date line.
  const last = dates[dates.length - 1];
  const current = connected(last, now.localDate, now) ? run : 0;
  return { current, best };
}

/** True if the user plausibly never lived the date between `before` and `after`. */
function skippedByDateLine(before: Moment | undefined, after: Moment | undefined): boolean {
  if (!before || !after) return false;
  return (
    after.tzOffsetMin - before.tzOffsetMin >= DATE_LINE_MIN_JUMP_MIN &&
    after.utc - before.utc < DATE_LINE_MAX_ELAPSED_MS
  );
}

// ---------- weekly ----------

function weeklyStreaks(
  dates: LocalDate[],
  timesPerWeek: number,
  now: Moment,
  weekStartsOn: Weekday,
): { current: number; best: number } {
  const perWeek = new Map<LocalDate, number>();
  for (const d of dates) {
    const w = startOfWeek(d, weekStartsOn);
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
  }
  const met = (week: LocalDate) => (perWeek.get(week) ?? 0) >= timesPerWeek;
  const thisWeek = startOfWeek(now.localDate, weekStartsOn);

  // Best: longest run of consecutive met weeks.
  const metWeeks = [...perWeek.keys()].filter(met).sort();
  let best = 0;
  let run = 0;
  for (let i = 0; i < metWeeks.length; i++) {
    run = i > 0 && diffDays(metWeeks[i - 1], metWeeks[i]) === 7 ? run + 1 : 1;
    best = Math.max(best, run);
  }

  // Current: the week in progress counts if already met, and never breaks the streak if not.
  let current = 0;
  let week = met(thisWeek) ? thisWeek : addDays(thisWeek, -7);
  while (met(week)) {
    current++;
    week = addDays(week, -7);
  }
  return { current, best };
}
