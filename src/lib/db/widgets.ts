import type { Db } from './db';

/** Which habit a One habit widget shows. `widgetId` is Android's number for that one placed widget. */
const key = (widgetId: number) => `widget_habit_${widgetId}`;

export async function getWidgetHabitId(db: Db, widgetId: number): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key(widgetId)]);
  return row ? JSON.parse(row.value) : null;
}

export async function setWidgetHabitId(db: Db, widgetId: number, habitId: string): Promise<void> {
  await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
    key(widgetId),
    JSON.stringify(habitId),
  ]);
}

/** Forget the choice when the widget is removed from the home screen. */
export async function clearWidgetHabitId(db: Db, widgetId: number): Promise<void> {
  await db.runAsync('DELETE FROM settings WHERE key = ?', [key(widgetId)]);
}
