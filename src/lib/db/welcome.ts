import type { Db } from './db';
import { listHabits } from './habits';
import { getSettings, updateSettings } from './settings';

/**
 * Whether to show the welcome. Only on a fresh install: someone updating from a version without
 * one already has habits, or at least a past update check, and goes straight to Today for good.
 */
export async function needsWelcome(db: Db): Promise<boolean> {
  const { welcomeDone, lastUpdateCheck } = await getSettings(db);
  if (welcomeDone) return false;
  const existing = lastUpdateCheck !== null || (await listHabits(db, { includeArchived: true })).length > 0;
  if (existing) await finishWelcome(db);
  return !existing;
}

export async function finishWelcome(db: Db): Promise<void> {
  await updateSettings(db, { welcomeDone: true });
}
