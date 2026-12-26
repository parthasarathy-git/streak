import type { StoredBuildHabit, StoredQuitHabit, Task } from '@/lib/db';
import { captureMoment, type HabitEvent } from '@/lib/streak';
import { addDays } from '@/lib/streak/dates';

import { checklist, oneHabit, todaySummary, type WidgetSource } from '../data';

// Saturday.
const now = captureMoment(new Date(2026, 11, 26, 9));
const today = now.localDate;

const build = (id: string, over: Partial<StoredBuildHabit> = {}): StoredBuildHabit => ({
  id,
  type: 'build',
  name: id,
  target: { kind: 'daily' },
  createdUtc: 0,
  createdLocalDate: '2026-12-01',
  archivedUtc: null,
  reminderMinutes: null,
  ...over,
});
const quit = (id: string, days: number): StoredQuitHabit => ({
  id,
  type: 'quit',
  name: id,
  startUtc: now.utc - days * 86_400_000,
  createdUtc: 0,
  createdLocalDate: '2026-12-01',
  archivedUtc: null,
  reminderMinutes: null,
});
const checkin = (habitId: string, daysAgo: number): HabitEvent => ({
  id: `${habitId}${daysAgo}`,
  habitId,
  kind: 'checkin',
  utc: now.utc - daysAgo * 86_400_000,
  localDate: addDays(today, -daysAgo),
  tzOffsetMin: now.tzOffsetMin,
  backdated: false,
});
const task = (id: string, over: Partial<Task> = {}): Task => ({
  id,
  title: id,
  note: '',
  dueDate: today,
  dueMinutes: null,
  createdUtc: 0,
  createdLocalDate: today,
  doneUtc: null,
  doneLocalDate: null,
  ...over,
});
const source = (over: Partial<WidgetSource> = {}): WidgetSource => ({ habits: [], tasks: [], now, weekStartsOn: 1, ...over });
const weekly = { target: { kind: 'weekly' as const, timesPerWeek: 2 } };

describe('checklist', () => {
  it('lists habits, then tasks by when they are due', () => {
    const rows = checklist(
      source({
        habits: [{ habit: build('Read'), events: [checkin('Read', 0)] }, { habit: quit('Sugar', 3), events: [] }],
        tasks: [task('Any time'), task('Nine', { dueMinutes: 540 }), task('Late', { dueDate: addDays(today, -1) }), task('Later', { dueDate: addDays(today, 1) }), task('Someday', { dueDate: null })],
      }),
    );
    expect(rows.map((r) => [r.kind, r.name, r.done])).toEqual([
      ['habit', 'Read', true],
      ['task', 'Late', false],
      ['task', 'Nine', false],
      ['task', 'Any time', false],
    ]);
    expect(rows.map((r) => r.late)).toEqual([false, true, true, false]);
  });

  it('keeps a ticked task in its place, for today only', () => {
    const done = { doneUtc: now.utc, doneLocalDate: today };
    const old = { dueDate: addDays(today, -3), doneUtc: now.utc - 1, doneLocalDate: addDays(today, -1) };
    const rows = checklist(source({ tasks: [task('A', done), task('B'), task('Old', old), task('Early', { ...done, dueDate: addDays(today, 5) })] }));
    expect(rows.map((r) => [r.name, r.done])).toEqual([['A', true], ['B', false]]);
  });

  it('drops a weekly habit once its target is met, but not on the day that met it', () => {
    const habit = build('Run', weekly);
    const names = (events: HabitEvent[]) => checklist(source({ habits: [{ habit, events }] })).map((r) => [r.name, r.detail]);
    expect(names([checkin('Run', 1)])).toEqual([['Run', '1 of 2 this week']]);
    expect(names([checkin('Run', 1), checkin('Run', 0)])).toEqual([['Run', '2 of 2 this week']]);
    expect(names([checkin('Run', 1), checkin('Run', 2)])).toEqual([]);
  });
});

describe('todaySummary', () => {
  it('counts daily habits and tasks, not weekly habits', () => {
    const s = todaySummary(
      source({
        habits: [{ habit: build('Read'), events: [checkin('Read', 0)] }, { habit: build('Run', weekly), events: [] }],
        tasks: [task('Bank')],
      }),
    );
    expect(s).toEqual({ done: 1, total: 2, headline: '1 to go today', next: ['Bank'] });
  });

  it('says when all is done, when nothing is due, and when the app is empty', () => {
    expect(todaySummary(source({ habits: [{ habit: build('Read'), events: [checkin('Read', 0)] }] })).headline).toBe('All done today');
    expect(todaySummary(source({ habits: [{ habit: quit('Sugar', 1), events: [] }] })).headline).toBe('Nothing due today');
    expect(todaySummary(source()).headline).toBe('Start a chain');
  });
});

describe('oneHabit', () => {
  it("shows a build habit's streak and this week", () => {
    const view = oneHabit(build('Read'), [checkin('Read', 0), checkin('Read', 1)], source());
    expect(view).toMatchObject({ kind: 'build', name: 'Read', value: '2', unit: 'days' });
    if (view.kind !== 'build') throw new Error();
    // Monday to Sunday: today is Saturday.
    expect(view.week.map((d) => d.state)).toEqual(['empty', 'empty', 'empty', 'empty', 'done', 'done', 'ahead']);
    expect(view.week.findIndex((d) => d.isToday)).toBe(5);
  });

  it('shows days before the habit existed as neither done nor empty', () => {
    const view = oneHabit(build('Read', { createdLocalDate: today }), [], source());
    if (view.kind !== 'build') throw new Error();
    expect(view.week.map((d) => d.state)).toEqual(['before', 'before', 'before', 'before', 'before', 'empty', 'ahead']);
    expect(view.unit).toBe('days');
  });

  it("shows a quit habit's days clean and the way to its next mark", () => {
    expect(oneHabit(quit('Sugar', 9), [], source())).toMatchObject({ kind: 'quit', value: '9', unit: 'days clean', goal: '14 days', progress: 2 / 7 });
    expect(oneHabit(quit('Sugar', 1), [], source())).toMatchObject({ value: '1', unit: 'day clean' });
  });

  it('says so when the habit is gone or archived', () => {
    expect(oneHabit(null, [], source()).kind).toBe('none');
    expect(oneHabit(build('Read', { archivedUtc: 1 }), [], source()).kind).toBe('none');
  });
});
