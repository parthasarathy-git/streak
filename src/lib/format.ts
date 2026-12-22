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
