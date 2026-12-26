import { archiveHabit, createHabit, createTask, getTask, getWidgetHabitId, clearWidgetHabitId, getSettings, listEvents, migrateDbIfNeeded, setWidgetHabitId } from '@/lib/db';
import { openTestDb } from '@/lib/db/test-db';
import { captureMoment } from '@/lib/streak';

import { applyTick } from '../actions';

const now = captureMoment(new Date(2026, 11, 26, 9));
const tomorrow = captureMoment(new Date(2026, 11, 27, 0, 10));

async function open() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  return db;
}

describe('applyTick', () => {
  it('checks a habit in once, however often it is tapped, and unchecks it', async () => {
    const db = await open();
    const { id } = await createHabit(db, { type: 'build', name: 'Read', target: { kind: 'daily' } }, now);
    expect(await applyTick(db, { kind: 'habit', id, done: true }, now)).toBe(true);
    await applyTick(db, { kind: 'habit', id, done: true }, now);
    const events = await listEvents(db, id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ kind: 'checkin', utc: now.utc, localDate: now.localDate, backdated: false });
    await applyTick(db, { kind: 'habit', id, done: false }, now);
    expect(await listEvents(db, id)).toHaveLength(0);
  });

  it("leaves yesterday alone when a widget that hasn't rolled over is tapped", async () => {
    const db = await open();
    const { id } = await createHabit(db, { type: 'build', name: 'Read', target: { kind: 'daily' } }, now);
    await applyTick(db, { kind: 'habit', id, done: true }, now);
    await applyTick(db, { kind: 'habit', id, done: false }, tomorrow);
    expect((await listEvents(db, id)).map((e) => e.localDate)).toEqual([now.localDate]);
  });

  it('completes and reopens a task', async () => {
    const db = await open();
    const { id } = await createTask(db, { title: 'Bank', note: '', dueDate: null, dueMinutes: null }, now);
    await applyTick(db, { kind: 'task', id, done: true }, now);
    expect((await getTask(db, id))?.doneLocalDate).toBe(now.localDate);
    await applyTick(db, { kind: 'task', id, done: false }, now);
    expect((await getTask(db, id))?.doneUtc).toBeNull();
  });

  it('ignores archived or deleted habits and malformed data', async () => {
    const db = await open();
    const { id } = await createHabit(db, { type: 'build', name: 'Read', target: { kind: 'daily' } }, now);
    await archiveHabit(db, id, now);
    await applyTick(db, { kind: 'habit', id, done: true }, now);
    expect(await listEvents(db, id)).toHaveLength(0);
    await applyTick(db, { kind: 'habit', id: 'gone', done: true }, now);
    expect(await applyTick(db, {}, now)).toBe(false);
    expect(await applyTick(db, undefined, now)).toBe(false);
  });
});

it("remembers each widget's habit apart from the settings", async () => {
  const db = await open();
  const before = await getSettings(db);
  await setWidgetHabitId(db, 7, 'a');
  await setWidgetHabitId(db, 7, 'b');
  expect(await getWidgetHabitId(db, 7)).toBe('b');
  expect(await getWidgetHabitId(db, 8)).toBeNull();
  expect(await getSettings(db)).toEqual(before);
  await clearWidgetHabitId(db, 7);
  expect(await getWidgetHabitId(db, 7)).toBeNull();
});
