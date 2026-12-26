'use no memo';

import { getCalendars } from 'expo-localization';
import type { WidgetInfo, WidgetRepresentation } from 'react-native-android-widget';

import { getHabit, getSettings, getWidgetHabitId, listEvents, listHabits, listTasks, type Db, type Settings } from '@/lib/db';
import { weekStartFromLocale } from '@/lib/habit-form';
import { captureMoment } from '@/lib/streak';

import { checklist, oneHabit, todaySummary, type OneHabit, type WidgetSource } from './data';
import type { WidgetName } from './names';
import { widgetLook, type Look } from './palette';
import { ChecklistWidget, HabitWidget, TodayWidget } from './views';

export interface WidgetData {
  db: Db;
  source: WidgetSource;
  settings: Settings;
}

/** One read of the database, shared by every widget being drawn. */
export async function loadWidgetData(db: Db): Promise<WidgetData> {
  const habits = await listHabits(db);
  return {
    db,
    settings: await getSettings(db),
    source: {
      habits: await Promise.all(habits.map(async (habit) => ({ habit, events: await listEvents(db, habit.id) }))),
      tasks: await listTasks(db),
      now: captureMoment(),
      weekStartsOn: weekStartFromLocale(getCalendars()[0]?.firstWeekday),
    },
  };
}

/**
 * Draws one widget. Following the phone's theme gives Android a light and a dark version, and it
 * swaps them by itself. A theme forced in Settings gives it just that one.
 */
export async function drawWidget(data: WidgetData, info: Pick<WidgetInfo, 'widgetName' | 'widgetId' | 'width' | 'height' | 'screenInfo'>): Promise<WidgetRepresentation> {
  const { source, settings } = data;
  const size = { width: info.width, height: info.height, fontScale: Math.max(1, info.screenInfo.fontScale) };
  const name = info.widgetName as WidgetName;
  const habit = name === 'HabitWidget' ? await chosenHabit(data, info.widgetId) : null;
  const summary = todaySummary(source);

  function draw(look: Look) {
    if (habit) return <HabitWidget view={habit} look={look} {...size} />;
    if (name === 'TodayWidget') return <TodayWidget summary={summary} look={look} {...size} />;
    return <ChecklistWidget rows={checklist(source)} summary={summary} look={look} {...size} />;
  }

  const { themeMode } = settings;
  if (themeMode !== 'system') return draw(widgetLook(settings, themeMode));
  return { light: draw(widgetLook(settings, 'light')), dark: draw(widgetLook(settings, 'dark')) };
}

async function chosenHabit({ db, source }: WidgetData, widgetId: number): Promise<OneHabit> {
  const id = await getWidgetHabitId(db, widgetId);
  const habit = id === null ? null : await getHabit(db, id);
  return oneHabit(habit, habit ? await listEvents(db, habit.id) : [], source);
}
