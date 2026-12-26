import { onDataChanged } from '@/lib/data-changes';
import { createHabit, getWidgetHabitId, listEvents, migrateDbIfNeeded, setWidgetHabitId, updateSettings, type Db } from '@/lib/db';
import { openTestDb } from '@/lib/db/test-db';
import { syncReminders } from '@/lib/notifications';
import { captureMoment } from '@/lib/streak';

import { TICK } from '../actions';
import { handleWidgetTask } from '../handler';

// Everything native is replaced; the database, the rules and the drawing are real.
let mockDb: Db;
const mockClosed = jest.fn(async () => {});
const mockDrawn: string[] = [];
const screenInfo = { screenHeightDp: 800, screenWidthDp: 400, density: 2, densityDpi: 320, fontScale: 1 };
const placed = (widgetName: string, widgetId: number) => ({ widgetName, widgetId, width: 340, height: 280, screenInfo });
const mockPlaced = [placed('TodayWidget', 1), placed('ChecklistWidget', 2), placed('HabitWidget', 3)];

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => Object.assign(Object.create(mockDb), mockDb, { closeAsync: mockClosed }) }));
jest.mock('@/lib/notifications', () => ({ syncReminders: jest.fn(async () => {}) }));
jest.mock('@expo/ui/jetpack-compose', () => ({ isDynamicColorAvailable: false, getMaterialColors: () => jest.requireActual('@/theme/dots').DOTS_PALETTE.light }));
jest.mock('react-native-android-widget', () => ({
  getWidgetInfo: async (name: string) => mockPlaced.filter((w) => w.widgetName === name),
  requestWidgetUpdateById: async ({ widgetName, widgetId, renderWidget }: { widgetName: string; widgetId: number; renderWidget: (i: unknown) => unknown }) => {
    await renderWidget(mockPlaced.find((w) => w.widgetId === widgetId));
    mockDrawn.push(widgetName);
  },
}));

const now = captureMoment();
let habitId: string;
const task = (widgetAction: 'WIDGET_CLICK' | 'WIDGET_UPDATE' | 'WIDGET_DELETED', widgetId: number, data?: object) => {
  const renderWidget = jest.fn();
  const run = handleWidgetTask({
    widgetInfo: mockPlaced[widgetId - 1],
    widgetAction,
    clickAction: data ? TICK : undefined,
    clickActionData: data as Record<string, unknown>,
    renderWidget,
  });
  return { run, renderWidget };
};

beforeEach(async () => {
  mockDb = openTestDb();
  await migrateDbIfNeeded(mockDb);
  habitId = (await createHabit(mockDb, { type: 'build', name: 'Read', target: { kind: 'daily' } }, now)).id;
  mockDrawn.length = 0;
  jest.clearAllMocks();
});

it('saves a tick once for a double tap, redraws every widget, updates open screens and reminders', async () => {
  const changed = jest.fn();
  const stop = onDataChanged(changed);
  const tap = { kind: 'habit', id: habitId, done: true };
  await Promise.all([task('WIDGET_CLICK', 2, tap).run, task('WIDGET_CLICK', 2, tap).run]);
  stop();
  expect(await listEvents(mockDb, habitId)).toHaveLength(1);
  expect(mockDrawn.slice(0, 3)).toEqual(['TodayWidget', 'ChecklistWidget', 'HabitWidget']);
  expect(changed).toHaveBeenCalled();
  expect(syncReminders).toHaveBeenCalled();
  expect(mockClosed).toHaveBeenCalledTimes(2);
});

it('gives Android light and dark when following the phone, and one version when the theme is forced', async () => {
  const auto = task('WIDGET_UPDATE', 1);
  await auto.run;
  expect(auto.renderWidget.mock.calls[0][0]).toEqual({ light: expect.anything(), dark: expect.anything() });
  await updateSettings(mockDb, { themeMode: 'dark' });
  const forced = task('WIDGET_UPDATE', 1);
  await forced.run;
  expect(forced.renderWidget.mock.calls[0][0]).not.toHaveProperty('light');
});

it('forgets the chosen habit when its widget is removed', async () => {
  await setWidgetHabitId(mockDb, 3, habitId);
  await task('WIDGET_DELETED', 3).run;
  expect(await getWidgetHabitId(mockDb, 3)).toBeNull();
});

it('keeps working after a task fails', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const good = mockDb;
  mockDb = { ...good, execAsync: async () => Promise.reject(new Error('locked')) };
  await task('WIDGET_UPDATE', 1).run;
  expect(warn).toHaveBeenCalled();
  mockDb = good;
  const next = task('WIDGET_UPDATE', 1);
  await next.run;
  expect(next.renderWidget).toHaveBeenCalledTimes(1);
  warn.mockRestore();
});
