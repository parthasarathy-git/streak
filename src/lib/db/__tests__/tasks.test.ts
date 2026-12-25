import { captureMoment } from '../../streak/dates';
import { migrateDbIfNeeded } from '../migrate';
import { completeTask, createTask, deleteTask, getTask, listTasks, reopenTask, updateTask } from '../tasks';
import { openTestDb } from '../test-db';
import type { NewTask } from '../types';

const now = captureMoment(new Date(2026, 11, 25, 9));
const task = (over: Partial<NewTask> = {}): NewTask => ({ title: 'Call the bank', note: '', dueDate: null, dueMinutes: null, ...over });

async function open() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  return db;
}

describe('tasks', () => {
  it('stores a task and reads it back', async () => {
    const db = await open();
    const made = await createTask(db, task({ note: 'Ask about the card', dueDate: '2026-12-26', dueMinutes: 18 * 60 }), now);
    expect(made).toMatchObject({
      title: 'Call the bank',
      note: 'Ask about the card',
      dueDate: '2026-12-26',
      dueMinutes: 1080,
      createdUtc: now.utc,
      createdLocalDate: '2026-12-25',
      doneUtc: null,
      doneLocalDate: null,
    });
    expect(await getTask(db, made.id)).toEqual(made);
    expect(await listTasks(db)).toEqual([made]);
  });

  it('completes with the UTC time and local date, and reopens', async () => {
    const db = await open();
    const { id } = await createTask(db, task(), now);
    await completeTask(db, id, now);
    expect(await getTask(db, id)).toMatchObject({ doneUtc: now.utc, doneLocalDate: '2026-12-25' });
    await reopenTask(db, id);
    expect(await getTask(db, id)).toMatchObject({ doneUtc: null, doneLocalDate: null });
  });

  it('keeps the first completion when completed twice', async () => {
    const db = await open();
    const { id } = await createTask(db, task(), now);
    await completeTask(db, id, now);
    await completeTask(db, id, captureMoment(new Date(2026, 11, 26, 9)));
    expect((await getTask(db, id))?.doneLocalDate).toBe('2026-12-25');
  });

  it('edits everything but its history, and deletes', async () => {
    const db = await open();
    const { id } = await createTask(db, task({ dueDate: '2026-12-26', dueMinutes: 60 }), now);
    await completeTask(db, id, now);
    await updateTask(db, id, task({ title: 'Email the bank' }));
    expect(await getTask(db, id)).toMatchObject({ title: 'Email the bank', dueDate: null, dueMinutes: null, doneUtc: now.utc });
    await deleteTask(db, id);
    expect(await getTask(db, id)).toBeNull();
  });

  it('refuses an empty title and a time without a date', async () => {
    const db = await open();
    await expect(createTask(db, task({ title: '  ' }), now)).rejects.toThrow();
    await expect(createTask(db, task({ dueMinutes: 60 }), now)).rejects.toThrow();
  });
});
