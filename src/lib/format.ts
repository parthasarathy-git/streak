import type { BuildTarget } from './streak/types';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Time clean on a quit habit: "45m", "4h 12m", "3d 4h". */
export function formatElapsed(ms: number): string {
  const t = Math.max(0, ms);
  const d = Math.floor(t / DAY);
  const h = Math.floor((t % DAY) / HOUR);
  const m = Math.floor((t % HOUR) / MIN);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function formatCount(n: number, unit: 'day' | 'week'): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

export function targetLabel(habit: { type: 'build'; target: BuildTarget } | { type: 'quit' }): string {
  if (habit.type === 'quit') return 'Quit';
  return habit.target.kind === 'daily' ? 'Every day' : `${habit.target.timesPerWeek}× a week`;
}

/** For a quit habit's current run: progress through the current 24 hours, and time left. */
export function untilNextDay(currentMs: number): { progress: number; nextDay: number; label: string } {
  const t = Math.max(0, currentMs);
  const intoDay = t % DAY;
  const left = DAY - intoDay;
  const h = Math.floor(left / HOUR);
  const m = Math.floor((left % HOUR) / MIN);
  const time = h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
  const nextDay = Math.floor(t / DAY) + 1;
  return { progress: intoDay / DAY, nextDay, label: `${time} to day ${nextDay}` };
}
