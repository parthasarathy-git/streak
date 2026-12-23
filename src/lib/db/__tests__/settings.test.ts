import { migrateDbIfNeeded } from '../migrate';
import { getSettings, updateSettings } from '../settings';
import { openTestDb } from '../test-db';

async function freshDb() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  return db;
}

const APPEARANCE = { themeMode: 'system', pureBlack: false, wallpaperColors: true, colorPreset: 'ember' } as const;

describe('settings', () => {
  it('starts with the defaults: no daily reminder, names hidden, update checks on', async () => {
    expect(await getSettings(await freshDb())).toEqual({ dailyReminderMinutes: null, showNames: false, updateChecks: true, ...APPEARANCE });
  });

  it('saves only the settings that change and keeps the rest', async () => {
    const db = await freshDb();
    await updateSettings(db, { dailyReminderMinutes: 20 * 60 });
    await updateSettings(db, { showNames: true });
    expect(await getSettings(db)).toEqual({ dailyReminderMinutes: 1200, showNames: true, updateChecks: true, ...APPEARANCE });
  });

  it('turns the daily reminder off again', async () => {
    const db = await freshDb();
    await updateSettings(db, { dailyReminderMinutes: 1200, updateChecks: false });
    await updateSettings(db, { dailyReminderMinutes: null });
    expect(await getSettings(db)).toEqual({ dailyReminderMinutes: null, showNames: false, updateChecks: false, ...APPEARANCE });
  });

  it('saves appearance choices', async () => {
    const db = await freshDb();
    await updateSettings(db, { themeMode: 'dark', pureBlack: true, wallpaperColors: false, colorPreset: 'ocean' });
    expect(await getSettings(db)).toMatchObject({ themeMode: 'dark', pureBlack: true, wallpaperColors: false, colorPreset: 'ocean' });
  });
});
