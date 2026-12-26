import { getWidgetInfo, requestWidgetUpdateById } from 'react-native-android-widget';

import type { Db } from '@/lib/db';

import { WIDGETS } from './names';
import { drawWidget, loadWidgetData } from './render';

/** Redraws every widget on the home screen. Reads the database only if there are any. */
export async function drawAllWidgets(db: Db): Promise<void> {
  const placed = (await Promise.all(WIDGETS.map((name) => getWidgetInfo(name)))).flat();
  if (placed.length === 0) return;
  const data = await loadWidgetData(db);
  for (const { widgetName, widgetId } of placed) {
    await requestWidgetUpdateById({ widgetName, widgetId, renderWidget: (info) => drawWidget(data, info) });
  }
}
