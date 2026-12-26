import type { Moment } from '../streak/types';
import type { Db } from './db';
import type { NewTask, Task } from './types';

interface TaskRow {
  id: string;
  title: string;
  note: string;
  due_date: string | null;
  due_minutes: number | null;
  created_utc: number;
  created_local_date: string;
  done_utc: number | null;
  done_local_date: string | null;
}

const toTask = (r: TaskRow): Task => ({
  id: r.id,
  title: r.title,
  note: r.note,
  dueDate: r.due_date,
  dueMinutes: r.due_minutes,
  createdUtc: r.created_utc,
  createdLocalDate: r.created_local_date,
  doneUtc: r.done_utc,
  doneLocalDate: r.done_local_date,
});

export async function createTask(db: Db, input: NewTask, now: Moment): Promise<Task> {
  const row = await db.getFirstAsync<TaskRow>(
    `INSERT INTO tasks (title, note, due_date, due_minutes, created_utc, created_local_date)
     VALUES (?, ?, ?, ?, ?, ?)
     RETURNING *`,
    [input.title, input.note, input.dueDate, input.dueMinutes, now.utc, now.localDate],
  );
  return toTask(row!);
}

export async function getTask(db: Db, id: string): Promise<Task | null> {
  const row = await db.getFirstAsync<TaskRow>('SELECT * FROM tasks WHERE id = ?', [id]);
  return row ? toTask(row) : null;
}

/** Every task, open and done, in the order they were added. */
export async function listTasks(db: Db): Promise<Task[]> {
  return (await db.getAllAsync<TaskRow>('SELECT * FROM tasks ORDER BY created_utc, rowid', [])).map(toTask);
}

export async function updateTask(db: Db, id: string, input: NewTask): Promise<void> {
  await db.runAsync('UPDATE tasks SET title = ?, note = ?, due_date = ?, due_minutes = ? WHERE id = ?', [
    input.title,
    input.note,
    input.dueDate,
    input.dueMinutes,
    id,
  ]);
}

/** Marks a task done now. A task that's already done keeps its first completion. */
export async function completeTask(db: Db, id: string, now: Moment): Promise<void> {
  await db.runAsync('UPDATE tasks SET done_utc = ?, done_local_date = ? WHERE id = ? AND done_utc IS NULL', [now.utc, now.localDate, id]);
}

export async function reopenTask(db: Db, id: string): Promise<void> {
  await db.runAsync('UPDATE tasks SET done_utc = NULL, done_local_date = NULL WHERE id = ?', [id]);
}

export async function deleteTask(db: Db, id: string): Promise<void> {
  await db.runAsync('DELETE FROM tasks WHERE id = ?', [id]);
}
