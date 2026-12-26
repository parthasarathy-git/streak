import type { StoredBuildHabit, StoredHabit, Task } from '@/lib/db/types';
import { buildProgress, quitProgress } from '@/lib/progress';
import { buildStats, quitStats, type BuildStats, type HabitEvent, type LocalDate, type Moment, type Weekday } from '@/lib/streak';
import { addDays, diffDays, startOfWeek } from '@/lib/streak/dates';
import { byDue, dueLabel, isTimePast } from '@/lib/tasks';

/** Everything the widgets are worked out from. `habits` are the active ones, in the app's order. */
export interface WidgetSource {
  habits: { habit: StoredHabit; events: HabitEvent[] }[];
  tasks: Task[];
  now: Moment;
  weekStartsOn: Weekday;
}

export interface ChecklistRow {
  kind: 'habit' | 'task';
  id: string;
  name: string;
  /** A second line, or empty. */
  detail: string;
  done: boolean;
  /** A task past its day or time. */
  late: boolean;
  /** Counts towards today's ring. Weekly habits don't: they aren't owed on any one day. */
  counts: boolean;
}

function habitRow(habit: StoredBuildHabit, stats: BuildStats): ChecklistRow | null {
  const { id, name, target } = habit;
  const row = { kind: 'habit', id, name, done: stats.doneToday, late: false } as const;
  if (target.kind === 'daily') return { ...row, detail: '', counts: true };
  const count = stats.thisWeekCount ?? 0;
  // Met on an earlier day: nothing to do until next week.
  if (count >= target.timesPerWeek && !stats.doneToday) return null;
  return { ...row, detail: `${count} of ${target.timesPerWeek} this week`, counts: false };
}

function taskRow(task: Task, now: Moment): ChecklistRow {
  const done = task.doneUtc !== null;
  return {
    kind: 'task',
    id: task.id,
    name: task.title,
    detail: done ? '' : dueLabel(task, now.localDate),
    done,
    late: !done && (task.dueDate! < now.localDate || isTimePast(task, now)),
    counts: true,
  };
}

/** What today asks for: habits, then tasks by when they're due. A ticked row keeps its place until midnight. */
export function checklist({ habits, tasks, now, weekStartsOn }: WidgetSource): ChecklistRow[] {
  const today = now.localDate;
  const habitRows = habits.flatMap(({ habit, events }) => {
    const row = habit.type === 'build' ? habitRow(habit, buildStats(habit, events, now, { weekStartsOn })) : null;
    return row ? [row] : [];
  });
  const taskRows = tasks
    .filter((t) => t.dueDate !== null && t.dueDate <= today && (t.doneUtc === null || t.doneLocalDate === today))
    .sort(byDue)
    .map((t) => taskRow(t, now));
  return [...habitRows, ...taskRows];
}

export interface TodaySummary {
  done: number;
  /** 0 when nothing is owed today: show no ring. */
  total: number;
  headline: string;
  /** Names still to do, in checklist order. */
  next: string[];
}

export function todaySummary(source: WidgetSource): TodaySummary {
  const rows = checklist(source).filter((r) => r.counts);
  const left = rows.filter((r) => !r.done);
  const empty = source.habits.length === 0 && source.tasks.length === 0;
  return {
    done: rows.length - left.length,
    total: rows.length,
    headline: left.length > 0 ? `${left.length} to go today` : rows.length > 0 ? 'All done today' : empty ? 'Start a chain' : 'Nothing due today',
    next: left.map((r) => r.name),
  };
}

export interface WeekDay {
  date: LocalDate;
  /** `before` the habit existed, `ahead` of today, or a day with or without a check-in. */
  state: 'done' | 'empty' | 'ahead' | 'before';
  isToday: boolean;
}

export type OneHabit =
  | { kind: 'build'; id: string; name: string; value: string; unit: string; message: string; week: WeekDay[] }
  | { kind: 'quit'; id: string; name: string; value: string; unit: string; message: string; progress: number; goal: string }
  /** Nothing chosen, or the habit was archived or deleted. */
  | { kind: 'none' };

export function oneHabit(habit: StoredHabit | null, events: HabitEvent[], { now, weekStartsOn }: Pick<WidgetSource, 'now' | 'weekStartsOn'>): OneHabit {
  if (!habit || habit.archivedUtc !== null) return { kind: 'none' };
  const { id, name } = habit;

  if (habit.type === 'quit') {
    const stats = quitStats(habit, events, now);
    const { progress, label, message } = quitProgress(stats);
    const days = stats.currentDays;
    return { kind: 'quit', id, name, value: String(days), unit: days === 1 ? 'day clean' : 'days clean', message, progress, goal: label };
  }

  const stats = buildStats(habit, events, now, { weekStartsOn });
  const doneDates = new Set(events.filter((e) => e.kind === 'checkin').map((e) => e.localDate));
  const first = startOfWeek(now.localDate, weekStartsOn);
  const week = Array.from({ length: 7 }, (_, i): WeekDay => {
    const date = addDays(first, i);
    const state = doneDates.has(date)
      ? 'done'
      : diffDays(now.localDate, date) > 0
        ? 'ahead'
        : diffDays(habit.createdLocalDate, date) < 0
          ? 'before'
          : 'empty';
    return { date, state, isToday: date === now.localDate };
  });
  return {
    kind: 'build',
    id,
    name,
    value: String(stats.current),
    unit: stats.current === 1 ? stats.unit : `${stats.unit}s`,
    message: buildProgress(stats, habit.target).message,
    week,
  };
}
