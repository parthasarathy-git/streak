import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { requestReminderSync } from '@/lib/notifications';

/**
 * Keeps reminders in step with the app: rebuilds them whenever the app comes back to the
 * foreground (the day may have changed), and opens the reminder's tab when one is tapped.
 * Renders nothing; mount once inside the database provider.
 */
export function ReminderBridge() {
  const db = useSQLiteContext();
  const router = useRouter();

  useEffect(() => {
    requestReminderSync(db);
    const appState = AppState.addEventListener('change', (state) => state === 'active' && requestReminderSync(db));
    return () => appState.remove();
  }, [db]);

  // Also covers the tap that started the app, which a listener could miss.
  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!tapped) return;
    router.navigate(tapped.notification.request.content.data?.url === '/tasks' ? '/tasks' : '/');
    // Handled: don't open it again if this mounts a second time.
    Notifications.clearLastNotificationResponse();
  }, [tapped, router]);

  return null;
}
