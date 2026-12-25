import { MIGRATIONS, migrateDbIfNeeded, SCHEMA_VERSION } from '../migrate';
import { openTestDb } from '../test-db';

describe('migrateDbIfNeeded', () => {
  it('creates the schema on a fresh database and records the version', async () => {
    const db = openTestDb();
    await migrateDbIfNeeded(db);

    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name", [],
    );
    expect(tables.map((t) => t.name)).toEqual(['events', 'habits', 'settings', 'tasks']);
    expect(await db.getFirstAsync('PRAGMA user_version', [])).toEqual({ user_version: SCHEMA_VERSION });
  });

  it('is safe to run on every app start', async () => {
    const db = openTestDb();
    await migrateDbIfNeeded(db);
    await migrateDbIfNeeded(db);
    expect(await db.getFirstAsync('PRAGMA user_version', [])).toEqual({ user_version: SCHEMA_VERSION });
  });

  it('turns on foreign keys for the connection', async () => {
    const db = openTestDb();
    await migrateDbIfNeeded(db);
    expect(await db.getFirstAsync('PRAGMA foreign_keys', [])).toEqual({ foreign_keys: 1 });
  });

  it('upgrades a v1 database to the latest version and keeps its data', async () => {
    const db = openTestDb();
    await db.execAsync(MIGRATIONS[0]);
    await db.execAsync('PRAGMA user_version = 1');
    await db.runAsync(
      "INSERT INTO habits (id, name, type, target_kind, created_utc, created_local_date) VALUES ('h1', 'Read', 'build', 'daily', 1, '2026-01-01')",
      [],
    );
    await migrateDbIfNeeded(db);
    expect(await db.getFirstAsync('SELECT name, reminder_minutes FROM habits', [])).toEqual({ name: 'Read', reminder_minutes: null });
    expect(await db.getFirstAsync('PRAGMA user_version', [])).toEqual({ user_version: SCHEMA_VERSION });
  });

  it('upgrades a v2 database to add tasks and keeps habits and settings', async () => {
    const db = openTestDb();
    await db.execAsync(MIGRATIONS[0]);
    await db.execAsync(MIGRATIONS[1]);
    await db.execAsync('PRAGMA user_version = 2');
    await db.runAsync(
      "INSERT INTO habits (id, name, type, target_kind, created_utc, created_local_date) VALUES ('h1', 'Read', 'build', 'daily', 1, '2026-01-01')",
      [],
    );
    await db.runAsync("INSERT INTO settings (key, value) VALUES ('app_style', '\"dots\"')", []);
    await migrateDbIfNeeded(db);
    expect(await db.getFirstAsync('SELECT count(*) AS n FROM tasks', [])).toEqual({ n: 0 });
    expect(await db.getFirstAsync('SELECT name FROM habits', [])).toEqual({ name: 'Read' });
    expect(await db.getFirstAsync('SELECT value FROM settings', [])).toEqual({ value: '"dots"' });
  });

  it('never stores a streak count', async () => {
    const db = openTestDb();
    await migrateDbIfNeeded(db);
    const cols = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM pragma_table_info('habits') UNION ALL SELECT name FROM pragma_table_info('events')", [],
    );
    expect(cols.map((c) => c.name).filter((n) => /streak|best|total/i.test(n))).toEqual([]);
  });
});
