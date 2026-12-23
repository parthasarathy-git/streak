import { at } from '../../streak/test-utils';
import { logCheckIn, listEvents } from '../events';
import {
  archiveHabit,
  createHabit,
  deleteHabit,
  getHabit,
  listArchivedHabits,
  listHabits,
  renameHabit,
  restoreHabit,
  setHabitReminder,
} from '../habits';
import { migrateDbIfNeeded } from '../migrate';
import { openTestDb } from '../test-db';

async function freshDb() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  return db;
}

const now = at('2026-01-10', '09:00', 330);

describe('habits', () => {
  it('creates a daily build habit', async () => {
    const db = await freshDb();
    const h = await createHabit(db, { type: 'build', name: '  Read  ', target: { kind: 'daily' } }, now);
    expect(h).toEqual({
      id: expect.any(String),
      type: 'build',
      name: 'Read',
      target: { kind: 'daily' },
      createdUtc: now.utc,
      createdLocalDate: '2026-01-10',
      archivedUtc: null,
      reminderMinutes: null,
    });
    expect(await getHabit(db, h.id)).toEqual(h);
  });

  it('creates a weekly build habit', async () => {
    const db = await freshDb();
    const h = await createHabit(db, { type: 'build', name: 'Gym', target: { kind: 'weekly', timesPerWeek: 3 } }, now);
    expect(await getHabit(db, h.id)).toMatchObject({ target: { kind: 'weekly', timesPerWeek: 3 } });
  });

  it('creates a quit habit with a start time, which may be in the past', async () => {
    const db = await freshDb();
    const startUtc = at('2025-12-01', '08:00', 330).utc;
    const h = await createHabit(db, { type: 'quit', name: 'Smoking', startUtc }, now);
    expect(await getHabit(db, h.id)).toMatchObject({ type: 'quit', startUtc, createdLocalDate: '2026-01-10' });
  });

  it('gives every habit a unique id', async () => {
    const db = await freshDb();
    const a = await createHabit(db, { type: 'build', name: 'A', target: { kind: 'daily' } }, now);
    const b = await createHabit(db, { type: 'build', name: 'B', target: { kind: 'daily' } }, now);
    expect(a.id).not.toBe(b.id);
  });

  it('rejects an empty name or an impossible weekly target', async () => {
    const db = await freshDb();
    await expect(createHabit(db, { type: 'build', name: '   ', target: { kind: 'daily' } }, now)).rejects.toThrow();
    await expect(
      createHabit(db, { type: 'build', name: 'X', target: { kind: 'weekly', timesPerWeek: 0 } }, now),
    ).rejects.toThrow();
    await expect(
      createHabit(db, { type: 'build', name: 'X', target: { kind: 'weekly', timesPerWeek: 8 } }, now),
    ).rejects.toThrow();
    expect(await listHabits(db)).toEqual([]);
  });

  it('returns null for an unknown id', async () => {
    const db = await freshDb();
    expect(await getHabit(db, 'nope')).toBeNull();
  });

  it('lists habits oldest first and hides archived ones unless asked', async () => {
    const db = await freshDb();
    const a = await createHabit(db, { type: 'build', name: 'A', target: { kind: 'daily' } }, now);
    const b = await createHabit(db, { type: 'build', name: 'B', target: { kind: 'daily' } }, at('2026-01-11'));
    await archiveHabit(db, a.id, at('2026-01-12'));

    expect((await listHabits(db)).map((h) => h.name)).toEqual(['B']);
    expect((await listHabits(db, { includeArchived: true })).map((h) => h.name)).toEqual(['A', 'B']);
    expect(await getHabit(db, a.id)).toMatchObject({ archivedUtc: at('2026-01-12').utc });
    expect(b.archivedUtc).toBeNull();
  });

  it('renames a habit', async () => {
    const db = await freshDb();
    const h = await createHabit(db, { type: 'build', name: 'A', target: { kind: 'daily' } }, now);
    await renameHabit(db, h.id, ' B ');
    expect(await getHabit(db, h.id)).toMatchObject({ name: 'B' });
    await expect(renameHabit(db, h.id, '')).rejects.toThrow();
  });

  it('archiving keeps all history', async () => {
    const db = await freshDb();
    const h = await createHabit(db, { type: 'build', name: 'A', target: { kind: 'daily' } }, now);
    await logCheckIn(db, h.id, now);
    await archiveHabit(db, h.id, now);
    expect(await listEvents(db, h.id)).toHaveLength(1);
  });

  it('deleting a habit deletes its events too', async () => {
    const db = await freshDb();
    const h = await createHabit(db, { type: 'build', name: 'A', target: { kind: 'daily' } }, now);
    await logCheckIn(db, h.id, now);
    await deleteHabit(db, h.id);
    expect(await getHabit(db, h.id)).toBeNull();
    expect(await db.getFirstAsync('SELECT count(*) AS n FROM events', [])).toEqual({ n: 0 });
  });
});

describe('archived habits', () => {
  it('lists archived habits, most recently archived first', async () => {
    const db = await freshDb();
    const a = await createHabit(db, { type: 'build', name: 'A', target: { kind: 'daily' } }, now);
    const b = await createHabit(db, { type: 'build', name: 'B', target: { kind: 'daily' } }, now);
    await createHabit(db, { type: 'build', name: 'C', target: { kind: 'daily' } }, now);
    await archiveHabit(db, a.id, at('2026-01-11'));
    await archiveHabit(db, b.id, at('2026-01-12'));
    expect((await listArchivedHabits(db)).map((h) => h.name)).toEqual(['B', 'A']);
  });

  it('restores an archived habit with its history', async () => {
    const db = await freshDb();
    const h = await createHabit(db, { type: 'build', name: 'A', target: { kind: 'daily' } }, now);
    await logCheckIn(db, h.id, now);
    await archiveHabit(db, h.id, at('2026-01-11'));
    await restoreHabit(db, h.id);
    expect(await getHabit(db, h.id)).toMatchObject({ archivedUtc: null });
    expect((await listHabits(db)).map((x) => x.id)).toEqual([h.id]);
    expect(await listArchivedHabits(db)).toEqual([]);
    expect(await listEvents(db, h.id)).toHaveLength(1);
  });

  it('stores a reminder time per habit, or none', async () => {
    const db = await freshDb();
    const h = await createHabit(db, { type: 'build', name: 'Read', target: { kind: 'daily' } }, now);
    await setHabitReminder(db, h.id, 7 * 60 + 30);
    expect((await getHabit(db, h.id))?.reminderMinutes).toBe(450);
    await setHabitReminder(db, h.id, null);
    expect((await getHabit(db, h.id))?.reminderMinutes).toBeNull();
  });
});
