import { migrateDbIfNeeded } from '../migrate';
import { getSettings, updateSettings } from '../settings';
import { openTestDb } from '../test-db';

async function freshDb() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  return db;
}

const LATER_DEFAULTS = {
  welcomeDone: false,
  appStyle: 'material',
  themeMode: 'system',
  pureBlack: false,
  wallpaperColors: true,
  colorPreset: 'ember',
  lastUpdateCheck: null,
  dismissedUpdate: null,
  pendingUpdate: null,
} as const;

describe('settings', () => {
  it('starts with the defaults: no daily reminder, names hidden, update checks on', async () => {
    expect(await getSettings(await freshDb())).toEqual({
      dailyReminderMinutes: null,
      showNames: false,
      updateChecks: true,
      ...LATER_DEFAULTS,
    });
  });

  it('saves only the settings that change and keeps the rest', async () => {
    const db = await freshDb();
    await updateSettings(db, { dailyReminderMinutes: 20 * 60 });
    await updateSettings(db, { showNames: true });
    expect(await getSettings(db)).toEqual({
      dailyReminderMinutes: 1200,
      showNames: true,
      updateChecks: true,
      ...LATER_DEFAULTS,
    });
  });

  it('turns the daily reminder off again', async () => {
    const db = await freshDb();
    await updateSettings(db, {
      dailyReminderMinutes: 1200,
      updateChecks: false,
    });
    await updateSettings(db, { dailyReminderMinutes: null });
    expect(await getSettings(db)).toEqual({
      dailyReminderMinutes: null,
      showNames: false,
      updateChecks: false,
      ...LATER_DEFAULTS,
    });
  });

  it('saves appearance choices', async () => {
    const db = await freshDb();
    await updateSettings(db, {
      appStyle: 'dots',
      themeMode: 'dark',
      pureBlack: true,
      wallpaperColors: false,
      colorPreset: 'ocean',
    });
    expect(await getSettings(db)).toMatchObject({
      appStyle: 'dots',
      themeMode: 'dark',
      pureBlack: true,
      wallpaperColors: false,
      colorPreset: 'ocean',
    });
  });

  it('remembers the last update check and a dismissed version', async () => {
    const db = await freshDb();
    await updateSettings(db, {
      lastUpdateCheck: '2026-12-23T12:00:00.000Z',
      dismissedUpdate: '1.2.0',
    });
    expect(await getSettings(db)).toMatchObject({
      lastUpdateCheck: '2026-12-23T12:00:00.000Z',
      dismissedUpdate: '1.2.0',
    });
  });

  it('keeps a found update until it is cleared', async () => {
    const db = await freshDb();
    const update = { version: '1.2.0', apkUrl: 'https://x/a.apk', size: 85_000_000, pageUrl: 'https://x/v1.2.0' };
    await updateSettings(db, { pendingUpdate: update });
    expect((await getSettings(db)).pendingUpdate).toEqual(update);
    await updateSettings(db, { pendingUpdate: null });
    expect((await getSettings(db)).pendingUpdate).toBeNull();
  });
});
