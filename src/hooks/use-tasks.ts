import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { useNow } from '@/hooks/use-now';
import { listTasks, type Task } from '@/lib/db';
import { requestReminderSync } from '@/lib/notifications';
import { groupTasks } from '@/lib/tasks';

/**
 * All tasks in their sections. Reloads when the screen gains focus and when `reload` is called.
 * Sections follow the clock, so a task becomes overdue at midnight without a reload.
 */
export function useTasks() {
  const db = useSQLiteContext();
  const [now, refreshNow] = useNow();
  const [tasks, setTasks] = useState<Task[] | null>(null);

  const reload = useCallback(async () => {
    setTasks(await listTasks(db));
    refreshNow();
    // Any change to tasks may change which reminders are needed.
    requestReminderSync(db);
  }, [db, refreshNow]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { groups: tasks && groupTasks(tasks, now.localDate), now, reload };
}
