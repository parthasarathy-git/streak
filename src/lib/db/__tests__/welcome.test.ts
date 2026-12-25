import { captureMoment } from '@/lib/streak';

import { createHabit, deleteHabit } from '../habits';
import { migrateDbIfNeeded } from '../migrate';
import { updateSettings } from '../settings';
import { openTestDb } from '../test-db';
import { finishWelcome, needsWelcome } from '../welcome';

async function freshDb() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  return db;
}

describe('needsWelcome', () => {
  it('shows on a fresh install, until it is finished', async () => {
    const db = await freshDb();
    expect(await needsWelcome(db)).toBe(true);
    await finishWelcome(db);
    expect(await needsWelcome(db)).toBe(false);
  });

  it('comes back when the app was closed partway, even if a style was already picked', async () => {
    const db = await freshDb();
    await updateSettings(db, { appStyle: 'dots', dailyReminderMinutes: 1200 });
    expect(await needsWelcome(db)).toBe(true);
  });

  it('never shows to someone who already has habits, even after they delete them all', async () => {
    const db = await freshDb();
    const now = captureMoment();
    const habit = await createHabit(db, { type: 'build', name: 'Read', target: { kind: 'daily' } }, now);
    expect(await needsWelcome(db)).toBe(false);
    await deleteHabit(db, habit.id);
    expect(await needsWelcome(db)).toBe(false);
  });

  it('never shows to someone updating without habits', async () => {
    const db = await freshDb();
    await updateSettings(db, { lastUpdateCheck: '2026-12-23T12:00:00.000Z' });
    expect(await needsWelcome(db)).toBe(false);
  });
});
