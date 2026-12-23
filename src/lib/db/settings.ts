import type { Db } from './db';

/** App-wide preferences. Stored as text key/value rows so adding one needs no migration. */
export interface Settings {
  /** Minutes after local midnight for the daily reminder, or null when it's off. */
  dailyReminderMinutes: number | null;
  /** Show habit names in notifications. Off by default: notifications stay private. */
  showNames: boolean;
  /** Check GitHub for a newer release once a day. */
  updateChecks: boolean;
}

const DEFAULTS: Settings = { dailyReminderMinutes: null, showNames: false, updateChecks: true };

const KEYS: Record<keyof Settings, string> = {
  dailyReminderMinutes: 'daily_reminder_minutes',
  showNames: 'show_names_in_notifications',
  updateChecks: 'update_checks',
};

export async function getSettings(db: Db): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings', []);
  const stored = new Map(rows.map((r) => [r.key, JSON.parse(r.value)]));
  const settings = { ...DEFAULTS };
  for (const field of Object.keys(KEYS) as (keyof Settings)[]) {
    if (stored.has(KEYS[field])) Object.assign(settings, { [field]: stored.get(KEYS[field]) });
  }
  return settings;
}

/** Saves the given settings; the others keep their values. */
export async function updateSettings(db: Db, patch: Partial<Settings>): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [field, value] of Object.entries(patch) as [keyof Settings, unknown][]) {
      await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
        KEYS[field],
        JSON.stringify(value),
      ]);
    }
  });
}
