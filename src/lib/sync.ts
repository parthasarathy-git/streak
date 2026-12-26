import type { Db } from '@/lib/db';
import { requestReminderSync } from '@/lib/notifications';
import { requestWidgetRefresh } from '@/widgets/refresh';

/** Bring everything outside the app's own screens up to date after a change: reminders and widgets. */
export function requestSync(db: Db): void {
  requestReminderSync(db);
  requestWidgetRefresh(db);
}
