import { at } from '../streak/test-utils';
import {
  chainCount,
  chainToForm,
  combineDateAndTime,
  frequencyPhrase,
  toHabitName,
  defaultHabitForm,
  formToNewHabit,
  localDateToPickerValue,
  pickerValueToLocalDate,
  weekStartFromLocale,
  type HabitForm,
} from '../habit-form';

const now = at('2026-01-10', '09:00', 330);
const form = (patch: Partial<HabitForm>): HabitForm => ({ ...defaultHabitForm, ...patch });

describe('formToNewHabit', () => {
  it('makes a daily build habit by default', () => {
    expect(formToNewHabit(form({ name: ' Read ' }), now)).toEqual({
      ok: true,
      habit: { type: 'build', name: 'Read', target: { kind: 'daily' } },
    });
  });

  it('makes a weekly build habit', () => {
    expect(formToNewHabit(form({ name: 'Gym', frequency: 'weekly', timesPerWeek: 3 }), now)).toEqual({
      ok: true,
      habit: { type: 'build', name: 'Gym', target: { kind: 'weekly', timesPerWeek: 3 } },
    });
  });

  it('makes a quit habit starting now, or at an earlier time', () => {
    expect(formToNewHabit(form({ name: 'Sugar', type: 'quit' }), now)).toEqual({
      ok: true,
      habit: { type: 'quit', name: 'Sugar', startUtc: now.utc },
    });
    const earlier = now.utc - 3 * 86_400_000;
    expect(formToNewHabit(form({ name: 'Sugar', type: 'quit', quitStart: earlier }), now)).toMatchObject({
      ok: true,
      habit: { startUtc: earlier },
    });
  });

  it('explains what is wrong', () => {
    expect(formToNewHabit(form({ name: '  ' }), now)).toEqual({ ok: false, error: 'Give your habit a name.' });
    expect(formToNewHabit(form({ name: 'x'.repeat(61) }), now)).toEqual({
      ok: false,
      error: 'Keep the name to 60 characters or fewer.',
    });
    expect(formToNewHabit(form({ name: 'Gym', frequency: 'weekly', timesPerWeek: 7 }), now)).toEqual({
      ok: false,
      error: 'Pick 1 to 6 times a week. For 7, choose "Every day".',
    });
    expect(formToNewHabit(form({ name: 'Sugar', type: 'quit', quitStart: now.utc + 60_000 }), now)).toEqual({
      ok: false,
      error: "The start time can't be in the future.",
    });
  });
});

describe('weekStartFromLocale', () => {
  it('converts the locale numbering (1 = Sunday) to JS numbering (0 = Sunday)', () => {
    expect(weekStartFromLocale(1)).toBe(0);
    expect(weekStartFromLocale(2)).toBe(1);
    expect(weekStartFromLocale(7)).toBe(6);
  });

  it('falls back to Monday when unknown', () => {
    expect(weekStartFromLocale(null)).toBe(1);
    expect(weekStartFromLocale(9)).toBe(1);
  });
});

describe('date picker conversions', () => {
  // The Android date picker works in UTC midnights, whatever the phone's time zone.
  it('reads the picked calendar date from UTC', () => {
    expect(pickerValueToLocalDate(new Date(Date.UTC(2026, 0, 5)))).toBe('2026-01-05');
    expect(localDateToPickerValue('2026-01-05')).toBe('2026-01-05T00:00:00.000Z');
  });

  it('combines a picked date with a picked time on the phone clock', () => {
    const time = new Date(2000, 0, 1, 21, 30);
    const d = combineDateAndTime('2026-01-05', time);
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 0, 5, 21, 30]);
  });
});

describe('chain picker', () => {
  it('maps filled links to a target', () => {
    expect(chainToForm(7)).toEqual({ frequency: 'daily' });
    expect(chainToForm(3)).toEqual({ frequency: 'weekly', timesPerWeek: 3 });
    expect(chainToForm(1)).toEqual({ frequency: 'weekly', timesPerWeek: 1 });
  });

  it('reads the filled count back from the form', () => {
    expect(chainCount(form({ frequency: 'daily' }))).toBe(7);
    expect(chainCount(form({ frequency: 'weekly', timesPerWeek: 4 }))).toBe(4);
  });

  it('says the target in words', () => {
    expect(frequencyPhrase(7)).toBe('every day');
    expect(frequencyPhrase(1)).toBe('once a week');
    expect(frequencyPhrase(2)).toBe('twice a week');
    expect(frequencyPhrase(5)).toBe('5 days a week');
  });
});

describe('habit names typed into the sentence', () => {
  it('starts the saved name with a capital', () => {
    expect(formToNewHabit(form({ name: 'read 10 pages' }), now)).toMatchObject({ habit: { name: 'Read 10 pages' } });
    expect(formToNewHabit(form({ name: '  sugar ', type: 'quit' }), now)).toMatchObject({ habit: { name: 'Sugar' } });
  });
});

describe('toHabitName', () => {
  it('trims and capitalises, or rejects empty names', () => {
    expect(toHabitName('  read  ')).toBe('Read');
    expect(toHabitName('   ')).toBeNull();
    expect(toHabitName('x'.repeat(61))).toBeNull();
  });
});
