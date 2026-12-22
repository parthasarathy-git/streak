import { migrateDbIfNeeded, SCHEMA_VERSION } from '../migrate';
import { openTestDb } from '../test-db';

describe('migrateDbIfNeeded', () => {
  it('creates the schema on a fresh database and records the version', async () => {
    const db = openTestDb();
    await migrateDbIfNeeded(db);

    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name", [],
    );
    expect(tables.map((t) => t.name)).toEqual(['events', 'habits']);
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

  it('never stores a streak count', async () => {
    const db = openTestDb();
    await migrateDbIfNeeded(db);
    const cols = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM pragma_table_info('habits') UNION ALL SELECT name FROM pragma_table_info('events')", [],
    );
    expect(cols.map((c) => c.name).filter((n) => /streak|best|total/i.test(n))).toEqual([]);
  });
});
