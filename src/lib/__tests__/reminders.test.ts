import type { Settings, StoredBuildHabit, Task } from '../db';
import { MAX_TASK_REMINDERS, planReminders, planTaskReminders, type ReminderItem } from '../reminders';
import { captureMoment } from '../streak/dates';
import type { BuildStats } from '../streak/types';

// Built from the test machine's own clock, like the app, so these pass in any time zone.
const local = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi);
// Wednesday 23 December 2026, 9:00. Weeks start on Monday (21 December).
const now = captureMoment(local(2026, 12, 23, 9));
const MONDAY = 1;

type ReminderSettings = Pick<Settings, 'dailyReminderMinutes' | 'showNames'>;
const off: ReminderSettings = { dailyReminderMinutes: null, showNames: false };
const daily8pm: ReminderSettings = { ...off, dailyReminderMinutes: 20 * 60 };

let n = 0;
function item(name: string, over: Partial<StoredBuildHabit> = {}, stats: Partial<BuildStats> = {}): ReminderItem {
  n += 1;
  return {
    habit: {
      id: `h${n}`,
      type: 'build',
      name,
      target: { kind: 'daily' },
      createdUtc: 0,
      createdLocalDate: '2026-12-01',
      archivedUtc: null,
      reminderMinutes: null,
      ...over,
    },
    stats: { unit: 'day', current: 0, best: 0, totalDays: 0, doneToday: false, ...stats },
  };
}
const plan = (items: ReminderItem[], settings: ReminderSettings, days = 3) => planReminders(items, settings, now, MONDAY, days);

describe('planReminders: daily reminder', () => {
  it('schedules nothing when reminders are off', () => {
    expect(plan([item('Read')], off)).toEqual([]);
  });

  it('fires every day at its time while something is left, without names by default', () => {
    const p = plan([item('Read'), item('Gym')], daily8pm);
    expect(p.map((r) => r.at)).toEqual([local(2026, 12, 23, 20), local(2026, 12, 24, 20), local(2026, 12, 25, 20)]);
    expect(p[0]).toMatchObject({ id: 'daily-2026-12-23', title: 'Streak', body: '2 habits left today' });
  });

  it('skips today once every habit is done, and counts only what is left', () => {
    expect(plan([item('Read', {}, { doneToday: true })], daily8pm).map((r) => r.id)).toEqual(['daily-2026-12-24', 'daily-2026-12-25']);
    expect(plan([item('Read', {}, { doneToday: true }), item('Gym')], daily8pm)[0].body).toBe('1 habit left today');
  });

  it('starts tomorrow when its time has already passed today', () => {
    expect(plan([item('Read')], { ...off, dailyReminderMinutes: 8 * 60 })[0].at).toEqual(local(2026, 12, 24, 8));
  });

  it('names what is left when names are on', () => {
    const names = { ...daily8pm, showNames: true };
    expect(plan([item('Read')], names)[0].body).toBe('Read is left today');
    expect(plan([item('Read'), item('Gym')], names)[0].body).toBe('Read and Gym are left today');
    expect(plan([item('Read'), item('Gym'), item('Walk')], names)[0].body).toBe('Read, Gym and 1 more are left today');
  });

  it('leaves out archived habits, and weekly habits whose target is met until the week ends', () => {
    const weekly = item('Gym', { target: { kind: 'weekly', timesPerWeek: 3 } }, { unit: 'week', thisWeekCount: 3 });
    const archived = item('Old', { archivedUtc: 1 });
    // Wednesday to Sunday nothing is left; Monday 28 December starts a new week.
    const p = plan([weekly, archived], daily8pm, 7);
    expect(p.map((r) => r.id)).toEqual(['daily-2026-12-28', 'daily-2026-12-29']);
  });

  it('schedules nothing when there are no build habits', () => {
    expect(plan([], daily8pm)).toEqual([]);
  });
});

describe('planReminders: per-habit reminder', () => {
  it("fires at the habit's own time while it isn't done, without its name by default", () => {
    const p = plan([item('Read', { id: 'r', reminderMinutes: 7 * 60 + 30 })], off);
    expect(p.map((r) => r.at)).toEqual([local(2026, 12, 24, 7, 30), local(2026, 12, 25, 7, 30)]);
    expect(p[0]).toMatchObject({ id: 'habit-r-2026-12-24', title: 'Streak', body: 'Time for a check-in' });
  });

  it('skips today once the habit is done, and names it when names are on', () => {
    const read = item('Read', { id: 'r', reminderMinutes: 18 * 60 }, { doneToday: true });
    expect(plan([read], off).map((r) => r.id)).toEqual(['habit-r-2026-12-24', 'habit-r-2026-12-25']);
    expect(plan([item('Read', { reminderMinutes: 18 * 60 })], { ...off, showNames: true })[0].body).toBe('Read · time to check in');
  });

  it('works alongside the daily reminder, in time order', () => {
    const p = plan([item('Read', { id: 'r', reminderMinutes: 18 * 60 })], daily8pm, 1);
    expect(p.map((r) => r.id)).toEqual(['habit-r-2026-12-23', 'daily-2026-12-23']);
  });

  it('plans 14 days by default', () => {
    expect(planReminders([item('Read')], daily8pm, now, MONDAY)).toHaveLength(14);
  });
});

describe('planTaskReminders', () => {
  const task = (id: string, over: Partial<Task> = {}): Task => ({
    id,
    title: 'Pay rent',
    note: '',
    dueDate: '2026-12-23',
    dueMinutes: 18 * 60,
    createdUtc: 0,
    createdLocalDate: '2026-12-01',
    doneUtc: null,
    doneLocalDate: null,
    ...over,
  });

  it('fires at the due time without the title by default, and opens Tasks', () => {
    expect(planTaskReminders([task('a')], false, now)).toEqual([
      { id: 'task-a', at: local(2026, 12, 23, 18), title: 'Streak', body: 'A task is due', url: '/tasks' },
    ]);
    expect(planTaskReminders([task('a')], true, now)[0].body).toBe('Pay rent');
  });

  it('skips tasks that are done, have no time, or are already past', () => {
    const skipped = [
      task('done', { doneUtc: 1, doneLocalDate: '2026-12-22' }),
      task('untimed', { dueMinutes: null }),
      task('undated', { dueDate: null, dueMinutes: null }),
      task('past', { dueMinutes: 8 * 60 }),
      task('this minute', { dueMinutes: 9 * 60 }),
    ];
    expect(planTaskReminders(skipped, false, now)).toEqual([]);
  });

  it('keeps only the soonest when there are too many for Android', () => {
    const many = Array.from({ length: MAX_TASK_REMINDERS + 5 }, (_, i) => task(`t${i}`, { dueDate: '2026-12-30', dueMinutes: 1000 - i }));
    const p = planTaskReminders(many, false, now);
    expect(p).toHaveLength(MAX_TASK_REMINDERS);
    expect(p[0].id).toBe(`task-t${MAX_TASK_REMINDERS + 4}`);
  });
});
