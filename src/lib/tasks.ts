import type { NewTask, Task } from './db/types';
import { formatTimeOfDay } from './format';
import { localTime } from './reminders';
import { diffDays } from './streak/dates';
import type { LocalDate, Moment } from './streak/types';

export const MAX_TITLE_LENGTH = 120;
export const MAX_NOTE_LENGTH = 1000;

type Due = Pick<Task, 'dueDate' | 'dueMinutes'>;

export interface TaskGroups {
  overdue: Task[];
  today: Task[];
  upcoming: Task[];
  noDate: Task[];
  done: Task[];
}

/** By day, then time. Tasks for any time come after the timed ones that day. */
export function byDue(a: Task, b: Task): number {
  if (a.dueDate !== b.dueDate) return a.dueDate! < b.dueDate! ? -1 : 1;
  return (a.dueMinutes ?? Infinity) === (b.dueMinutes ?? Infinity) ? 0 : (a.dueMinutes ?? Infinity) - (b.dueMinutes ?? Infinity);
}

/** The Tasks screen's sections. A task is overdue once its day has passed, whatever its time. */
export function groupTasks(tasks: Task[], today: LocalDate): TaskGroups {
  const open = tasks.filter((t) => t.doneUtc === null);
  const dated = open.filter((t) => t.dueDate !== null).sort(byDue);
  return {
    overdue: dated.filter((t) => t.dueDate! < today),
    today: dated.filter((t) => t.dueDate === today),
    upcoming: dated.filter((t) => t.dueDate! > today),
    noDate: open.filter((t) => t.dueDate === null),
    done: tasks.filter((t) => t.doneUtc !== null).sort((a, b) => b.doneUtc! - a.doneUtc!),
  };
}

/** Whether a timed task's moment has come: no reminder can fire for it any more. */
export function isTimePast({ dueDate, dueMinutes }: Due, now: Moment): boolean {
  return dueDate !== null && dueMinutes !== null && localTime(dueDate, dueMinutes).getTime() <= now.utc;
}

/** "Yesterday", "Tomorrow", "Mon" within the week, otherwise "15 Jan" (with the year when it's far off). */
function dayLabel(date: LocalDate, today: LocalDate): string {
  const days = diffDays(today, date);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  const day = localTime(date, 0);
  if (days > 1 && days < 7) return day.toLocaleDateString(undefined, { weekday: 'short' });
  return day.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: Math.abs(days) > 300 ? 'numeric' : undefined,
  });
}

/** When a task is due, for its row. Today is left out: the section already says it. */
export function dueLabel({ dueDate, dueMinutes }: Due, today: LocalDate): string {
  if (dueDate === null) return '';
  const time = dueMinutes === null ? '' : formatTimeOfDay(dueMinutes);
  if (dueDate === today) return time;
  const day = dayLabel(dueDate, today);
  return time ? `${day}, ${time}` : day;
}

/** The date as the form's sentence says it: "I need to call the bank / tomorrow". */
export function duePhrase(dueDate: LocalDate | null, today: LocalDate): string {
  if (dueDate === null) return 'someday';
  const days = diffDays(today, dueDate);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `on ${localTime(dueDate, 0).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}`;
}

export type TaskForm = NewTask;

export const defaultTaskForm: TaskForm = { title: '', note: '', dueDate: null, dueMinutes: null };

/**
 * A stored task back into the form. The title continues a sentence there ("I need to pay rent"), so
 * its capital goes, except in words like "NASA". Saving puts it back.
 */
export function taskToForm({ title, note, dueDate, dueMinutes }: Task): TaskForm {
  const word = title.split(' ')[0];
  const sentence = word.length > 1 && word.slice(1) !== word.slice(1).toLowerCase() ? title : title[0].toLowerCase() + title.slice(1);
  return { title: sentence, note, dueDate, dueMinutes };
}

export function formToTask(form: TaskForm): { ok: true; task: NewTask } | { ok: false; error: string } {
  const title = form.title.trim();
  if (!title) return { ok: false, error: 'Say what needs doing.' };
  return {
    ok: true,
    // Typed mid-sentence in lowercase ("I need to call the bank"); stored as a title.
    task: {
      title: title[0].toUpperCase() + title.slice(1),
      note: form.note.trim(),
      dueDate: form.dueDate,
      dueMinutes: form.dueDate === null ? null : form.dueMinutes,
    },
  };
}
