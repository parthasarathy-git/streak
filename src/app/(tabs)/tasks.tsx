import { SnackbarHost, type SnackbarHostRef } from '@expo/ui/jetpack-compose';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Fab } from '@/components/fab';
import { GroupedList } from '@/components/grouped-list';
import { Icon } from '@/components/icons';
import { EmptyState, FAB_BOTTOM, SNACKBAR_BOTTOM, TabScreen } from '@/components/tab-screen';
import { TaskRow } from '@/components/task-row';
import { dayName } from '@/hooks/use-habit-actions';
import { useTasks } from '@/hooks/use-tasks';
import { completeTask, reopenTask, type Task } from '@/lib/db';
import { captureMoment } from '@/lib/streak';
import { M3Host, M3Text, usePalette } from '@/theme/m3';

/** Older finished tasks stay stored; showing them all would only slow the list down. */
const DONE_SHOWN = 50;

export default function TasksScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const c = usePalette();
  const { groups, now, reload } = useTasks();
  const snackbar = useRef<SnackbarHostRef>(null);
  const [showDone, setShowDone] = useState(false);

  const toggle = async (task: Task) => {
    if (task.doneUtc !== null) {
      await reopenTask(db, task.id);
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Virtual_Key);
      return reload();
    }
    await completeTask(db, task.id, captureMoment());
    Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm);
    await reload();
    // Not awaited: the task is done once the data has reloaded; Undo is extra.
    snackbar.current?.showSnackbar({ message: `${task.title}: done`, actionLabel: 'Undo', duration: 'long' }).then(async (result) => {
      if (result !== 'actionPerformed') return;
      await reopenTask(db, task.id);
      await reload();
    });
  };

  const rows = (tasks: Task[]) =>
    tasks.map((task) => (
      <TaskRow
        key={task.id}
        task={task}
        now={now}
        onToggle={() => toggle(task)}
        onOpen={() => router.push({ pathname: '/task', params: { id: task.id } })}
      />
    ));

  const open = groups ? groups.overdue.length + groups.today.length + groups.upcoming.length + groups.noDate.length : 0;

  return (
    <TabScreen
      title="Tasks"
      subtitle={dayName(now.localDate)}
      floating={
        <>
          <Fab label="New task" bottom={FAB_BOTTOM} onPress={() => router.push('/task')} />
          <M3Host matchContents={{ vertical: true }} pointerEvents="box-none" style={styles.snackbar}>
            <SnackbarHost ref={snackbar} />
          </M3Host>
        </>
      }>
      {groups && (
        <>
          {open === 0 && (
            <EmptyState
              title={groups.done.length > 0 ? 'Nothing left to do' : 'Nothing to do yet'}
              hint="Add something you need to do once, like calling the bank. Give it a time to get a reminder."
            />
          )}
          {groups.overdue.length > 0 && <GroupedList title="Overdue">{rows(groups.overdue)}</GroupedList>}
          {groups.today.length > 0 && <GroupedList title="Today">{rows(groups.today)}</GroupedList>}
          {groups.upcoming.length > 0 && <GroupedList title="Upcoming">{rows(groups.upcoming)}</GroupedList>}
          {groups.noDate.length > 0 && <GroupedList title="No date">{rows(groups.noDate)}</GroupedList>}

          {groups.done.length > 0 && (
            <View style={styles.done}>
              <Pressable
                onPress={() => setShowDone((s) => !s)}
                accessibilityRole="button"
                accessibilityLabel={`Done, ${groups.done.length}`}
                accessibilityState={{ expanded: showDone }}
                style={({ pressed }) => [styles.doneToggle, pressed && { backgroundColor: c.surfaceContainerHigh }]}>
                <M3Text variant="labelLarge" color={c.onSurfaceVariant}>
                  {`Done · ${groups.done.length}`}
                </M3Text>
                <View style={showDone && styles.expanded}>
                  <Icon name="chevronRight" size={18} color={c.onSurfaceVariant} />
                </View>
              </Pressable>
              {showDone && <GroupedList>{rows(groups.done.slice(0, DONE_SHOWN))}</GroupedList>}
              {showDone && groups.done.length > DONE_SHOWN && (
                <M3Text variant="bodySmall" color={c.onSurfaceVariant} style={styles.note}>
                  {`Showing the last ${DONE_SHOWN}`}
                </M3Text>
              )}
            </View>
          )}
        </>
      )}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  snackbar: { position: 'absolute', left: 0, right: 0, bottom: SNACKBAR_BOTTOM },
  done: { gap: 8 },
  doneToggle: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 48,
    paddingLeft: 16,
    paddingRight: 12,
    borderRadius: 24,
  },
  expanded: { transform: [{ rotate: '90deg' }] },
  note: { paddingHorizontal: 16 },
});
