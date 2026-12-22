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
  const trimmed = form.name.trim();
  if (!trimmed) return { ok: false, error: 'Give your habit a name.' };
  // Typed mid-sentence in lowercase ("I will read 10 pages"); stored as a title.
  const name = trimmed[0].toUpperCase() + trimmed.slice(1);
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

/** A name as typed (often lowercase, mid-sentence) to a stored title, or null if empty or too long. */
export function toHabitName(typed: string): string | null {
  const trimmed = typed.trim();
  if (!trimmed || trimmed.length > MAX_NAME_LENGTH) return null;
  return trimmed[0].toUpperCase() + trimmed.slice(1);
}

/** The chain picker: filling n of 7 links means n days a week; all 7 means every day. */
export function chainToForm(filled: number): Pick<HabitForm, 'frequency'> & Partial<Pick<HabitForm, 'timesPerWeek'>> {
  return filled >= 7 ? { frequency: 'daily' } : { frequency: 'weekly', timesPerWeek: filled };
}

export const chainCount = (form: HabitForm): number => (form.frequency === 'daily' ? 7 : form.timesPerWeek);

export function frequencyPhrase(filled: number): string {
  if (filled >= 7) return 'every day';
  if (filled === 1) return 'once a week';
  if (filled === 2) return 'twice a week';
  return `${filled} days a week`;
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
