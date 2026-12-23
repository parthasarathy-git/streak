import type { HabitEvent, Moment, QuitHabit, QuitStats } from './types';

const DAY_MS = 86_400_000;
const days = (ms: number) => Math.floor(ms / DAY_MS);

/**
 * Quit habits are measured in real elapsed time (UTC), so time zone and DST changes never
 * affect them. A "day" is a full 24 hours.
 */
export function quitStats(habit: QuitHabit, events: HabitEvent[], now: Moment): QuitStats {
  const endUtc = Math.min(now.utc, habit.archivedUtc ?? Infinity);
  if (endUtc <= habit.startUtc) {
    return { currentMs: 0, currentDays: 0, bestMs: 0, bestDays: 0, totalDays: 0, slipCount: 0 };
  }

  const slips = events
    .filter((e) => e.kind === 'slip' && e.utc >= habit.startUtc && e.utc <= endUtc)
    .map((e) => e.utc)
    .sort((a, b) => a - b);

  // Runs are the clean stretches between start, each slip, and now (or the archive moment).
  const boundaries = [habit.startUtc, ...slips, endUtc];
  const runs = boundaries.slice(1).map((t, i) => t - boundaries[i]);

  const currentMs = runs[runs.length - 1];
  const bestMs = Math.max(...runs);
  return {
    currentMs,
    currentDays: days(currentMs),
    bestMs,
    bestDays: days(bestMs),
    totalDays: runs.reduce((sum, r) => sum + days(r), 0),
    slipCount: slips.length,
  };
}
