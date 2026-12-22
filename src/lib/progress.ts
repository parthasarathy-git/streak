import type { BuildStats, BuildTarget, QuitStats } from './streak/types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Milestones come every 7 days: 7, 14, 21, … */
export const MILESTONE_DAYS = 7;

/** What a row on Today shows: a bar (0–1), what the bar is heading for, and one line about how it's going. */
export interface HabitProgress {
  progress: number;
  label: string;
  message: string;
}

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/** True on the day a daily streak lands on 7, 14, 21, … */
export function isMilestone(current: number): boolean {
  return current > 0 && current % MILESTONE_DAYS === 0;
}

/** The next milestone at or after `days`, where a streak sitting on one counts as having reached it. */
function milestoneFor(days: number): number {
  return isMilestone(days) ? days : (Math.floor(days / MILESTONE_DAYS) + 1) * MILESTONE_DAYS;
}

export function buildProgress(stats: BuildStats, target: BuildTarget): HabitProgress {
  return { ...buildBar(stats, target), message: buildMessage(stats) };
}

function buildBar(stats: BuildStats, target: BuildTarget): Omit<HabitProgress, 'message'> {
  if (target.kind === 'weekly') {
    const done = stats.thisWeekCount ?? 0;
    return { progress: Math.min(1, done / target.timesPerWeek), label: `${done} of ${target.timesPerWeek} this week` };
  }
  const goal = milestoneFor(stats.current);
  return { progress: isMilestone(stats.current) ? 1 : (stats.current % MILESTONE_DAYS) / MILESTONE_DAYS, label: count(goal, 'day') };
}

/** First matching rule wins; see the design doc's table. */
function buildMessage({ unit, current, best, totalDays }: BuildStats): string {
  const consistentFrom = unit === 'week' ? 2 : MILESTONE_DAYS;
  if (totalDays === 0) return 'Fresh start';
  if (current === 0) return `New chain · best ${count(best, unit)}`;
  if (current >= best && current >= consistentFrom) {
    return unit === 'week' ? `Consistent · ${count(current, 'week')} on target` : `Consistent · ${count(current, 'day')} without a miss`;
  }
  if (current >= best) return `Building · ${count(current, unit)} in a row`;
  if (best - current <= 3) return `Close · ${count(best - current, unit)} to beat your best`;
  return `Back on track · ${count(current, unit)}`;
}

export function quitProgress(stats: QuitStats): HabitProgress {
  const goal = (Math.floor(stats.currentMs / (MILESTONE_DAYS * DAY_MS)) + 1) * MILESTONE_DAYS;
  const progress = (stats.currentMs % (MILESTONE_DAYS * DAY_MS)) / (MILESTONE_DAYS * DAY_MS);
  return { progress, label: count(goal, 'day'), message: quitMessage(stats) };
}

function quitMessage({ currentDays, bestDays, slipCount }: QuitStats): string {
  if (currentDays === 0) return slipCount === 0 ? 'Day one' : `Fresh start · best ${count(bestDays, 'day')}`;
  if (currentDays >= bestDays && currentDays >= MILESTONE_DAYS) return `Determined · ${count(currentDays, 'day')} clean`;
  if (currentDays >= bestDays) return `Holding on · ${count(currentDays, 'day')} clean`;
  if (bestDays - currentDays <= 3) return `Close · ${count(bestDays - currentDays, 'day')} to beat your best`;
  return `Back at it · ${count(currentDays, 'day')} clean`;
}
