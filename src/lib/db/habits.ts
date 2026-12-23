import type { Moment } from '../streak/types';
import type { Db } from './db';
import type { NewHabit, StoredHabit } from './types';

interface HabitRow {
  id: string;
  name: string;
  type: 'build' | 'quit';
  target_kind: 'daily' | 'weekly' | null;
  times_per_week: number | null;
  start_utc: number | null;
  created_utc: number;
  created_local_date: string;
  archived_utc: number | null;
  reminder_minutes: number | null;
}

function toHabit(r: HabitRow): StoredHabit {
  const meta = {
    id: r.id,
    name: r.name,
    createdUtc: r.created_utc,
    createdLocalDate: r.created_local_date,
    archivedUtc: r.archived_utc,
    reminderMinutes: r.reminder_minutes,
  };
  if (r.type === 'quit') return { ...meta, type: 'quit', startUtc: r.start_utc! };
  return {
    ...meta,
    type: 'build',
    target: r.target_kind === 'weekly' ? { kind: 'weekly', timesPerWeek: r.times_per_week! } : { kind: 'daily' },
  };
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Habit name cannot be empty');
  return trimmed;
}

export async function createHabit(db: Db, input: NewHabit, now: Moment): Promise<StoredHabit> {
  const row = await db.getFirstAsync<HabitRow>(
    `INSERT INTO habits (name, type, target_kind, times_per_week, start_utc, created_utc, created_local_date)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     RETURNING *`,
    [
      cleanName(input.name),
      input.type,
      input.type === 'build' ? input.target.kind : null,
      input.type === 'build' && input.target.kind === 'weekly' ? input.target.timesPerWeek : null,
      input.type === 'quit' ? input.startUtc : null,
      now.utc,
      now.localDate,
    ],
  );
  return toHabit(row!);
}

export async function getHabit(db: Db, id: string): Promise<StoredHabit | null> {
  const row = await db.getFirstAsync<HabitRow>('SELECT * FROM habits WHERE id = ?', [id]);
  return row ? toHabit(row) : null;
}

export async function listHabits(db: Db, options: { includeArchived?: boolean } = {}): Promise<StoredHabit[]> {
  const rows = await db.getAllAsync<HabitRow>(
    `SELECT * FROM habits ${options.includeArchived ? '' : 'WHERE archived_utc IS NULL'} ORDER BY created_utc, rowid`,
    [],
  );
  return rows.map(toHabit);
}

export async function renameHabit(db: Db, id: string, name: string): Promise<void> {
  await db.runAsync('UPDATE habits SET name = ? WHERE id = ?', [cleanName(name), id]);
}

/** Sets this habit's daily reminder time (minutes after local midnight), or turns it off with null. */
export async function setHabitReminder(db: Db, id: string, minutes: number | null): Promise<void> {
  await db.runAsync('UPDATE habits SET reminder_minutes = ? WHERE id = ?', [minutes, id]);
}

/** Hides a habit but keeps all its history. */
export async function archiveHabit(db: Db, id: string, now: Moment): Promise<void> {
  await db.runAsync('UPDATE habits SET archived_utc = ? WHERE id = ?', [now.utc, id]);
}

/** Archived habits, most recently archived first. */
export async function listArchivedHabits(db: Db): Promise<StoredHabit[]> {
  const rows = await db.getAllAsync<HabitRow>(
    'SELECT * FROM habits WHERE archived_utc IS NOT NULL ORDER BY archived_utc DESC, rowid DESC',
    [],
  );
  return rows.map(toHabit);
}

/** Brings an archived habit back to Today, with all its history. */
export async function restoreHabit(db: Db, id: string): Promise<void> {
  await db.runAsync('UPDATE habits SET archived_utc = NULL WHERE id = ?', [id]);
}

/** Permanently removes a habit and all its events. Only on explicit user request. */
export async function deleteHabit(db: Db, id: string): Promise<void> {
  await db.runAsync('DELETE FROM habits WHERE id = ?', [id]);
}
