import { isRunningInExpoGo } from 'expo';
import { getCalendars } from 'expo-localization';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import { getSettings, listEvents, listHabits, listTasks, type Db } from '@/lib/db';
import { weekStartFromLocale } from '@/lib/habit-form';
import { planReminders, planTaskReminders, type ReminderItem } from '@/lib/reminders';
import { buildStats, captureMoment } from '@/lib/streak';

/**
 * Local reminder notifications. Android notifications belong to a "channel", which the user
 * can tune in the system settings (sound, importance). All of Streak's reminders use one.
 */
const CHANNEL_ID = 'reminders';

/**
 * Expo Go runs many projects in one app and manages channels itself; creating our own there
 * crashes inside Expo Go's native code. In Expo Go, skip it and use Expo Go's default channel.
 */
const OWN_CHANNEL = !isRunningInExpoGo();

// Show reminders even while the app is open, as a normal banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensureChannel() {
  if (!OWN_CHANNEL) return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Reminders',
    importance: AndroidImportance.HIGH,
  });
}

/**
 * Asks to show notifications if Streak may still ask (Android 13+ shows a system prompt).
 * Returns whether notifications are allowed. Call when the user turns a reminder on.
 */
export async function ensureReminderPermission(): Promise<boolean> {
  // On Android 13+ the system prompt only appears once a channel exists.
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Whether Android lets Streak show notifications right now. Never asks. */
export async function remindersAllowed(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

/** Replaces every scheduled reminder with a fresh plan from the current data and settings. */
async function rebuild(db: Db): Promise<void> {
  const settings = await getSettings(db);
  const habits = (await listHabits(db)).filter((h) => h.type === 'build');
  const now = captureMoment();
  const taskPlan = planTaskReminders(await listTasks(db), settings.showNames, now);
  const habitsOn = settings.dailyReminderMinutes !== null || habits.some((h) => h.reminderMinutes !== null);

  await Notifications.cancelAllScheduledNotificationsAsync();
  if ((!habitsOn && taskPlan.length === 0) || !(await Notifications.getPermissionsAsync()).granted) return;
  await ensureChannel();

  const weekStartsOn = weekStartFromLocale(getCalendars()[0]?.firstWeekday);
  const items: ReminderItem[] = await Promise.all(
    habits.map(async (habit) => ({ habit, stats: buildStats(habit, await listEvents(db, habit.id), now, { weekStartsOn }) })),
  );

  for (const r of [...planReminders(items, settings, now, weekStartsOn), ...taskPlan]) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, data: { url: r.url } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: OWN_CHANNEL ? CHANNEL_ID : undefined },
    });
  }
}

let running: Promise<void> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Rebuild reminders now, and wait for it. For widget taps, where nothing runs once the task has ended. */
export function syncReminders(db: Db): Promise<void> {
  running = running.then(() => rebuild(db)).catch((e) => console.warn('[reminders] sync failed', e));
  return running;
}

/**
 * Rebuild reminders soon. Calls made close together (a check-in reloads several screens) are
 * merged into one, and runs never overlap. Errors are logged, never thrown: a reminder that
 * failed to schedule must not break a check-in.
 */
export function requestReminderSync(db: Db): void {
  clearTimeout(timer);
  timer = setTimeout(() => syncReminders(db), 300);
}
