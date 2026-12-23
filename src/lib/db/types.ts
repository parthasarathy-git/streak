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

type ValidationReason = Extract<ValidationResult, { ok: false }>['reason'];

export type LogResult =
  | { ok: true; event: HabitEvent }
  | { ok: false; reason: ValidationReason | 'not-found' | 'wrong-type' | 'archived' };
