import type { Task } from '../db/types';
import { captureMoment } from '../streak/dates';
import { defaultTaskForm, dueLabel, duePhrase, formToTask, groupTasks, isTimePast, taskToForm } from '../tasks';
import { formatTimeOfDay } from '../format';

const today = '2026-12-25'; // a Friday
let n = 0;
const task = (title: string, over: Partial<Task> = {}): Task => ({
  id: `t${++n}`,
  title,
  note: '',
  dueDate: null,
  dueMinutes: null,
  createdUtc: n,
  createdLocalDate: '2026-12-01',
  doneUtc: null,
  doneLocalDate: null,
  ...over,
});
const titles = (tasks: Task[]) => tasks.map((t) => t.title);

describe('groupTasks', () => {
  it('sorts tasks into groups by day', () => {
    const g = groupTasks(
      [
        task('late', { dueDate: '2026-12-24' }),
        task('now', { dueDate: today }),
        task('next', { dueDate: '2026-12-26' }),
        task('someday'),
        task('done', { dueDate: '2026-12-24', doneUtc: 5, doneLocalDate: today }),
      ],
      today,
    );
    expect(titles(g.overdue)).toEqual(['late']);
    expect(titles(g.today)).toEqual(['now']);
    expect(titles(g.upcoming)).toEqual(['next']);
    expect(titles(g.noDate)).toEqual(['someday']);
    expect(titles(g.done)).toEqual(['done']);
  });

  it('orders by day, then time, with untimed tasks last in their day', () => {
    const g = groupTasks(
      [
        task('b any time', { dueDate: '2026-12-26' }),
        task('c', { dueDate: '2026-12-27', dueMinutes: 0 }),
        task('b late', { dueDate: '2026-12-26', dueMinutes: 1200 }),
        task('b early', { dueDate: '2026-12-26', dueMinutes: 65 }),
      ],
      today,
    );
    expect(titles(g.upcoming)).toEqual(['b early', 'b late', 'b any time', 'c']);
  });

  it('lists the most recently done first, and keeps undated tasks in the order they were added', () => {
    const g = groupTasks([task('one'), task('two'), task('old', { doneUtc: 1 }), task('new', { doneUtc: 2 })], today);
    expect(titles(g.noDate)).toEqual(['one', 'two']);
    expect(titles(g.done)).toEqual(['new', 'old']);
  });

  it('moves an unfinished task to overdue when the day changes', () => {
    const t = task('pay', { dueDate: today, dueMinutes: 1439 });
    expect(titles(groupTasks([t], today).today)).toEqual(['pay']);
    expect(titles(groupTasks([t], '2026-12-26').overdue)).toEqual(['pay']);
  });
});

describe('isTimePast', () => {
  const at = (h: number, m = 0) => captureMoment(new Date(2026, 11, 25, h, m));
  it('is true only once a timed task is past its minute', () => {
    const t = task('pay', { dueDate: today, dueMinutes: 18 * 60 });
    expect(isTimePast(t, at(17, 59))).toBe(false);
    expect(isTimePast(t, at(18, 0))).toBe(true);
    expect(isTimePast(task('any', { dueDate: '2026-12-24' }), at(12))).toBe(false);
  });
});

describe('labels', () => {
  const due = (dueDate: string | null, dueMinutes: number | null = null) => ({ dueDate, dueMinutes });
  const six = formatTimeOfDay(18 * 60);

  it('shows only the time for today', () => {
    expect(dueLabel(due(today, 1080), today)).toBe(six);
    expect(dueLabel(due(today), today)).toBe('');
    expect(dueLabel(due(null), today)).toBe('');
  });

  it('uses near words, then weekdays, then dates', () => {
    expect(dueLabel(due('2026-12-24'), today)).toBe('Yesterday');
    expect(dueLabel(due('2026-12-26', 1080), today)).toBe(`Tomorrow, ${six}`);
    expect(dueLabel(due('2026-12-28'), today)).toMatch(/Mon/);
    expect(dueLabel(due('2027-01-15'), today)).toMatch(/15/);
    // The same weekday a week away would read as today, so it gets a date.
    expect(dueLabel(due('2027-01-01'), today)).toMatch(/1/);
  });

  it('reads as part of the sentence in the form', () => {
    expect(duePhrase(null, today)).toBe('someday');
    expect(duePhrase(today, today)).toBe('today');
    expect(duePhrase('2026-12-26', today)).toBe('tomorrow');
    expect(duePhrase('2026-12-28', today)).toMatch(/^on /);
  });
});

describe('formToTask', () => {
  it('cleans up the title and note', () => {
    expect(formToTask({ ...defaultTaskForm, title: ' call the bank ', note: ' card \n' })).toEqual({
      ok: true,
      task: { title: 'Call the bank', note: 'card', dueDate: null, dueMinutes: null },
    });
  });

  it('needs a title', () => {
    expect(formToTask({ ...defaultTaskForm, title: '  ' })).toMatchObject({ ok: false });
  });

  it('drops a time that has no date', () => {
    expect(formToTask({ ...defaultTaskForm, title: 'x', dueMinutes: 60 })).toMatchObject({ task: { dueMinutes: null } });
  });

  it('round-trips a stored task', () => {
    const t = task('Pay', { note: 'n', dueDate: today, dueMinutes: 5 });
    expect(formToTask(taskToForm(t))).toMatchObject({ task: { title: 'Pay', note: 'n', dueDate: today, dueMinutes: 5 } });
  });

  it('continues the sentence in lowercase when editing, except for words in capitals', () => {
    expect(taskToForm(task('Pay rent')).title).toBe('pay rent');
    expect(taskToForm(task('NASA report')).title).toBe('NASA report');
    expect(formToTask(taskToForm(task('Pay rent')))).toMatchObject({ task: { title: 'Pay rent' } });
  });
});
