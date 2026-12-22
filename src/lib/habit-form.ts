import type { NewHabit } from './db/types';
import type { LocalDate, Moment, Weekday } from './streak/types';

export const MAX_NAME_LENGTH = 60;

export interface HabitForm {
  name: string;
  type: 'build' | 'quit';
  frequency: 'daily' | 'weekly';
  timesPerWeek: number;
  /** Quit habits: 'now', or an earlier moment in UTC ms. */
  quitStart: 'now' | number;
}

export const defaultHabitForm: HabitForm = {
  name: '',
  type: 'build',
  frequency: 'daily',
  timesPerWeek: 3,
  quitStart: 'now',
};

export function formToNewHabit(form: HabitForm, now: Moment): { ok: true; habit: NewHabit } | { ok: false; error: string } {
  const name = form.name.trim();
  if (!name) return { ok: false, error: 'Give your habit a name.' };
  if (name.length > MAX_NAME_LENGTH) return { ok: false, error: `Keep the name to ${MAX_NAME_LENGTH} characters or fewer.` };

  if (form.type === 'quit') {
    const startUtc = form.quitStart === 'now' ? now.utc : form.quitStart;
    if (startUtc > now.utc) return { ok: false, error: "The start time can't be in the future." };
    return { ok: true, habit: { type: 'quit', name, startUtc } };
  }

  if (form.frequency === 'daily') return { ok: true, habit: { type: 'build', name, target: { kind: 'daily' } } };
  const n = form.timesPerWeek;
  if (!Number.isInteger(n) || n < 1 || n > 6) {
    return { ok: false, error: 'Pick 1 to 6 times a week. For 7, choose "Every day".' };
  }
  return { ok: true, habit: { type: 'build', name, target: { kind: 'weekly', timesPerWeek: n } } };
}

/** expo-localization numbers weekdays 1 = Sunday … 7 = Saturday; the streak logic uses 0 = Sunday. */
export function weekStartFromLocale(firstWeekday: number | null | undefined): Weekday {
  if (firstWeekday && Number.isInteger(firstWeekday) && firstWeekday >= 1 && firstWeekday <= 7) {
    return (firstWeekday - 1) as Weekday;
  }
  return 1;
}

// The Android (Material 3) date picker represents a calendar day as midnight UTC,
// regardless of the phone's time zone. These convert to and from our LocalDate.
export const pickerValueToLocalDate = (picked: Date): LocalDate => picked.toISOString().slice(0, 10);
export const localDateToPickerValue = (date: LocalDate): string => `${date}T00:00:00.000Z`;

/** A picked calendar date plus a picked time, as a moment on the phone's clock. */
export function combineDateAndTime(date: LocalDate, time: Date): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, time.getHours(), time.getMinutes());
}
