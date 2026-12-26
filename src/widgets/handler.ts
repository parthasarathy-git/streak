import { openDatabaseAsync } from 'expo-sqlite';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { notifyDataChanged } from '@/lib/data-changes';
import { clearWidgetHabitId, migrateDbIfNeeded, type Db } from '@/lib/db';
import { syncReminders } from '@/lib/notifications';
import { captureMoment } from '@/lib/streak';

import { applyTick, TICK } from './actions';
import { drawAllWidgets } from './draw-all';
import { drawWidget, loadWidgetData } from './render';

let queue: Promise<void> = Promise.resolve();

/**
 * Runs when Android has something for a widget: it was added, resized, tapped, or its half hour is
 * up. The app may be closed; Android then starts its JavaScript without a screen (a "headless
 * task") and gives it 30 seconds. One at a time, so quick taps are saved in order.
 */
export function handleWidgetTask(props: WidgetTaskHandlerProps): Promise<void> {
  const run = queue.then(() => handle(props));
  queue = run.catch((e) => console.warn('[widgets] task failed', e));
  return queue;
}

async function handle({ widgetInfo, widgetAction, clickAction, clickActionData, renderWidget }: WidgetTaskHandlerProps) {
  // Shares the app's connection if the app has it open; closing only gives up this use of it.
  const db = await openDatabaseAsync('streak.db');
  try {
    // A widget can be the first thing to run after an update, before the app is opened.
    await migrateDbIfNeeded(db);
    if (widgetAction === 'WIDGET_DELETED') return await clearWidgetHabitId(db, widgetInfo.widgetId);
    if (widgetAction === 'WIDGET_CLICK' && clickAction === TICK) return await tick(db, clickActionData);
    renderWidget(await drawWidget(await loadWidgetData(db), widgetInfo));
  } finally {
    await db.closeAsync();
  }
}

async function tick(db: Db, data: unknown) {
  if (!(await applyTick(db, data, captureMoment()))) return;
  // First what the user is looking at, then the rest.
  await drawAllWidgets(db);
  notifyDataChanged();
  await syncReminders(db);
}
