import type { BuildHabit, BuildTarget, HabitEvent, LocalDate, QuitHabit, ValidationResult } from '../streak/types';

interface HabitMeta {
  name: string;
  createdUtc: number;
  createdLocalDate: LocalDate;
  archivedUtc: number | null;
  /** Minutes after local midnight for this habit's own reminder, or null when it has none. */
  reminderMinutes: number | null;
}

export type StoredBuildHabit = BuildHabit & HabitMeta;
export type StoredQuitHabit = QuitHabit & HabitMeta;
export type StoredHabit = StoredBuildHabit | StoredQuitHabit;

export type NewHabit =
  | { type: 'build'; name: string; target: BuildTarget }
  | { type: 'quit'; name: string; startUtc: number };

/** Something to do once. Anything recurring is a habit. */
export interface Task {
  id: string;
  title: string;
  /** Empty when there is none. */
  note: string;
  /** The day it's due on the phone's calendar, or null for no date. */
  dueDate: LocalDate | null;
  /** Minutes after midnight on `dueDate`, or null for any time that day. */
  dueMinutes: number | null;
  createdUtc: number;
  createdLocalDate: LocalDate;
  doneUtc: number | null;
  doneLocalDate: LocalDate | null;
}

export type NewTask = Pick<Task, 'title' | 'note' | 'dueDate' | 'dueMinutes'>;

type ValidationReason = Extract<ValidationResult, { ok: false }>['reason'];

export type LogResult =
  | { ok: true; event: HabitEvent }
  | { ok: false; reason: ValidationReason | 'not-found' | 'wrong-type' | 'archived' };
