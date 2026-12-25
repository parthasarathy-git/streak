import type { Db } from './db';

/**
 * Each entry upgrades the schema by one version. Never edit a migration that has shipped:
 * phones that already ran it won't run it again. Add a new entry instead.
 */
export const MIGRATIONS: string[] = [
  // v1: habits and their events. Streaks are never stored, only computed from events.
  `
  CREATE TABLE habits (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    type TEXT NOT NULL CHECK (type IN ('build', 'quit')),
    target_kind TEXT CHECK (target_kind IN ('daily', 'weekly')),
    times_per_week INTEGER CHECK (times_per_week BETWEEN 1 AND 7),
    start_utc INTEGER,
    created_utc INTEGER NOT NULL,
    created_local_date TEXT NOT NULL,
    archived_utc INTEGER,
    CHECK (
      (type = 'build' AND target_kind IS NOT NULL AND start_utc IS NULL
        AND (target_kind = 'weekly') = (times_per_week IS NOT NULL))
      OR
      (type = 'quit' AND target_kind IS NULL AND times_per_week IS NULL AND start_utc IS NOT NULL)
    )
  );

  CREATE TABLE events (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    habit_id TEXT NOT NULL REFERENCES habits (id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('checkin', 'slip')),
    utc INTEGER NOT NULL,
    local_date TEXT NOT NULL,
    tz_offset_min INTEGER NOT NULL,
    backdated INTEGER NOT NULL CHECK (backdated IN (0, 1)),
    logged_utc INTEGER NOT NULL
  );

  CREATE INDEX events_by_habit ON events (habit_id, utc);
  `,
  // v2: reminders. A habit's own reminder time (minutes after local midnight, NULL = off),
  // and app settings as key/value pairs.
  `
  ALTER TABLE habits ADD COLUMN reminder_minutes INTEGER CHECK (reminder_minutes BETWEEN 0 AND 1439);

  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
  // v3: one-off tasks. Due dates are the phone's own date and time (minutes after midnight),
  // with no zone. Completing keeps the UTC time and the local date, as events do.
  `
  CREATE TABLE tasks (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    note TEXT NOT NULL DEFAULT '',
    due_date TEXT,
    due_minutes INTEGER CHECK (due_minutes BETWEEN 0 AND 1439),
    created_utc INTEGER NOT NULL,
    created_local_date TEXT NOT NULL,
    done_utc INTEGER,
    done_local_date TEXT,
    CHECK (due_minutes IS NULL OR due_date IS NOT NULL),
    CHECK ((done_utc IS NULL) = (done_local_date IS NULL))
  );
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** Run on every app start (SQLiteProvider's onInit). Applies only the migrations not yet run. */
export async function migrateDbIfNeeded(db: Db): Promise<void> {
  // WAL is faster for an app that reads often; it's stored in the file, so it sticks.
  await db.execAsync('PRAGMA journal_mode = WAL');
  // Foreign keys are off by default in SQLite and must be turned on for every connection.
  await db.execAsync('PRAGMA foreign_keys = ON');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
