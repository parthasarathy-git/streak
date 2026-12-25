import type { AvailableUpdate } from '@/lib/updates';

import type { Db } from './db';

export type ThemeMode = 'system' | 'light' | 'dark';
export type AppStyle = 'material' | 'dots';

/** App-wide preferences. Stored as text key/value rows so adding one needs no migration. */
export interface Settings {
  /** Minutes after local midnight for the daily reminder, or null when it's off. */
  dailyReminderMinutes: number | null;
  /** Show habit names and task titles in notifications. Off by default: notifications stay private. */
  showNames: boolean;
  /** Check GitHub for a newer release once a day. */
  updateChecks: boolean;
  /** The first-run welcome has been finished, or was never needed. */
  welcomeDone: boolean;
  /** The overall look: Material You, or the black-and-white Dot matrix. */
  appStyle: AppStyle;
  /** Follow the phone's light/dark setting, or force one. */
  themeMode: ThemeMode;
  /** True black backgrounds in dark mode, for AMOLED screens. */
  pureBlack: boolean;
  /** Take the colours from the wallpaper (Android 12+) instead of a preset. */
  wallpaperColors: boolean;
  /** Id of the colour preset used when wallpaper colours are off or unavailable. */
  colorPreset: string;
  /** When the last automatic update check ran (ISO time), or null if never. */
  lastUpdateCheck: string | null;
  /** The update version the user dismissed; its banner stays hidden until a newer one. */
  dismissedUpdate: string | null;
  /** The newer release the last check found, so the banner survives a restart until the next check. */
  pendingUpdate: AvailableUpdate | null;
}

const DEFAULTS: Settings = {
  dailyReminderMinutes: null,
  showNames: false,
  updateChecks: true,
  welcomeDone: false,
  appStyle: 'material',
  themeMode: 'system',
  pureBlack: false,
  wallpaperColors: true,
  colorPreset: 'ember',
  lastUpdateCheck: null,
  dismissedUpdate: null,
  pendingUpdate: null,
};

const KEYS: Record<keyof Settings, string> = {
  dailyReminderMinutes: 'daily_reminder_minutes',
  showNames: 'show_names_in_notifications',
  updateChecks: 'update_checks',
  welcomeDone: 'welcome_done',
  appStyle: 'app_style',
  themeMode: 'theme_mode',
  pureBlack: 'pure_black',
  wallpaperColors: 'wallpaper_colors',
  colorPreset: 'color_preset',
  lastUpdateCheck: 'last_update_check',
  dismissedUpdate: 'dismissed_update',
  pendingUpdate: 'pending_update',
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
