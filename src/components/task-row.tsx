import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ListRow } from '@/components/grouped-list';
import { Icon } from '@/components/icons';
import type { Task } from '@/lib/db';
import type { Moment } from '@/lib/streak';
import { dueLabel, isTimePast } from '@/lib/tasks';
import { M3Text, radius, usePalette } from '@/theme/m3';

export function TaskRow({ task, now, onToggle, onOpen }: { task: Task; now: Moment; onToggle: () => Promise<void>; onOpen: () => void }) {
  const c = usePalette();
  const done = task.doneUtc !== null;
  const due = dueLabel(task, now.localDate);
  const late = !done && task.dueDate !== null && (task.dueDate < now.localDate || isTimePast(task, now));

  return (
    <ListRow
      onPress={onOpen}
      accessibilityLabel={[task.title, done ? 'done' : due && `${late ? 'was due' : 'due'} ${due}`, task.note].filter(Boolean).join(', ')}
      leading={<TaskTick done={done} title={task.title} onPress={onToggle} />}
      title={task.title}
      titleLines={2}
      titleColor={done ? c.onSurfaceVariant : undefined}
      supporting={done ? undefined : due || undefined}
      supportingColor={late ? c.error : undefined}
      below={
        task.note && !done ? (
          <M3Text variant="bodyMedium" color={c.onSurfaceVariant} numberOfLines={1}>
            {task.note}
          </M3Text>
        ) : undefined
      }
      style={styles.row}
    />
  );
}

/**
 * A plain round tick. The cookie is kept for a completed habit day. Like the check-in button, it
 * flips on touch and the saved state takes over once `onPress` settles.
 */
function TaskTick({ done, title, onPress }: { done: boolean; title: string; onPress: () => Promise<void> }) {
  const c = usePalette();
  const [guess, setGuess] = useState<boolean | null>(null);
  const shown = guess ?? done;

  const handlePress = async () => {
    setGuess(!shown);
    try {
      await onPress();
    } finally {
      setGuess(null);
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={guess !== null}
      accessibilityRole="checkbox"
      accessibilityLabel={shown ? `${title}: done. Tap to reopen` : `Mark ${title} done`}
      accessibilityState={{ checked: shown }}
      android_ripple={{ color: c.onSurface, borderless: true, radius: 24 }}
      style={styles.tick}>
      <View style={[styles.circle, { borderColor: shown ? c.primary : c.outline }, shown && { backgroundColor: c.primary }]}>
        {shown && <Icon name="check" size={16} color={c.onPrimary} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The tick's touch area is 48dp; pulling it out keeps the circle on the list's 16dp edge.
  row: { minHeight: 64, paddingVertical: 8, paddingLeft: 4, gap: 4 },
  tick: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 24, height: 24, borderRadius: radius.full, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
