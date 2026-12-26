import { AlertDialog, DatePickerDialog, Text as ComposeText, TextButton, TimePickerDialog } from '@expo/ui/jetpack-compose';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNow } from '@/hooks/use-now';
import { createTask, deleteTask, getTask, updateTask, type Task } from '@/lib/db';
import { formatTimeOfDay, minutesOfDay } from '@/lib/format';
import { localDateToPickerValue, pickerValueToLocalDate } from '@/lib/habit-form';
import { ensureReminderPermission, remindersAllowed } from '@/lib/notifications';
import { captureMoment } from '@/lib/streak';
import { addDays } from '@/lib/streak/dates';
import {
  defaultTaskForm,
  duePhrase,
  formToTask,
  isTimePast,
  MAX_NOTE_LENGTH,
  MAX_TITLE_LENGTH,
  taskToForm,
  type TaskForm,
} from '@/lib/tasks';
import { M3Host, M3Text, radius, useIsDots, usePalette, useType } from '@/theme/m3';

/** New task, or an existing one when opened with an id. */
export default function TaskScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const db = useSQLiteContext();
  const c = usePalette();
  // undefined while loading, null when it's gone.
  const [task, setTask] = useState<Task | null | undefined>(undefined);

  useEffect(() => {
    if (id) getTask(db, id).then(setTask);
  }, [db, id]);

  if (!id) return <TaskEditor />;
  if (task) return <TaskEditor task={task} />;
  return (
    <View style={[styles.container, styles.center, { backgroundColor: c.surface }]}>
      {task === null && (
        <M3Text variant="bodyLarge" color={c.onSurfaceVariant}>
          This task no longer exists
        </M3Text>
      )}
    </View>
  );
}

/**
 * A task as one sentence with blanks, like the new habit pledge: "I need to / call the bank /
 * tomorrow / at 6:00 pm". A new task is saved by its button; edits are also saved on the way out.
 */
function TaskEditor({ task }: { task?: Task }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const c = usePalette();
  const typeScale = useType();
  const dots = useIsDots();
  const insets = useSafeAreaInsets();
  const [now] = useNow();
  const today = now.localDate;

  const [initial] = useState<TaskForm>(() => (task ? taskToForm(task) : defaultTaskForm));
  const [form, setForm] = useState<TaskForm>(initial);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [dialog, setDialog] = useState<'date' | 'time' | 'delete' | null>(null);
  const [allowed, setAllowed] = useState(true);

  const update = (patch: Partial<TaskForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError(null);
  };
  const close = () => setDialog(null);

  // `now` refreshes when the app comes back, for example from Android's notification settings.
  const timed = form.dueMinutes !== null;
  useEffect(() => {
    if (timed) remindersAllowed().then(setAllowed, () => {});
  }, [timed, now]);

  const pickTime = (time: Date) => {
    close();
    update({ dueMinutes: minutesOfDay(time) });
    ensureReminderPermission().then(setAllowed, (e) => console.warn('[tasks] permission check failed', e));
  };

  const reject = (message: string) => {
    Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject);
    setError(message);
  };

  /** Writes the form. An existing task left without a title keeps its old one. */
  const commit = async (): Promise<void> => {
    const result = formToTask({ ...form, title: task && !form.title.trim() ? task.title : form.title });
    if (!result.ok) throw new Error(result.error);
    if (task) await updateTask(db, task.id, result.task);
    else await createTask(db, result.task, captureMoment());
  };

  const changed = (Object.keys(initial) as (keyof TaskForm)[]).some((k) => form[k] !== initial[k]);

  // Going back saves an edit, as renaming a habit does. Hold the way out until it's written, so
  // the list reloads with it.
  usePreventRemove(task !== undefined && changed && !saving && !deleted, ({ repeat }) => {
    setSaving(true);
    commit()
      .catch((e) => console.warn('[tasks] save failed', e))
      .finally(repeat);
  });

  const save = async () => {
    const check = formToTask(form);
    if (!check.ok) return reject(check.error);
    setSaving(true);
    try {
      await commit();
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm);
      router.back();
    } catch (e) {
      setSaving(false);
      reject(`Couldn't save the task. ${e instanceof Error ? e.message : ''}`.trim());
    }
  };

  const remove = async () => {
    // Not `task!.id`: React Compiler would then read it while rendering, and a new task has none.
    if (!task) return;
    close();
    await deleteTask(db, task.id);
    // Leaving waits for the next render, when the guard above is off.
    setDeleted(true);
  };
  useEffect(() => {
    if (deleted) router.back();
  }, [deleted, router]);

  // The clock opens on the saved time, or the next full hour.
  const timeStart = new Date(now.utc);
  if (form.dueMinutes === null) timeStart.setHours(timeStart.getHours() + 1, 0, 0, 0);
  else timeStart.setHours(Math.floor(form.dueMinutes / 60), form.dueMinutes % 60, 0, 0);

  const tomorrow = addDays(today, 1);
  const picked = form.dueDate !== null && form.dueDate !== today && form.dueDate !== tomorrow;
  const selectionColor = dots ? c.surfaceContainerHighest : c.primaryContainer;

  return (
    <View style={[styles.container, { backgroundColor: c.surface }]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.sentenceBlock}>
          <M3Text variant="displaySmall" color={c.onSurface} style={styles.sentence}>
            I need to
          </M3Text>
          <TextInput
            value={form.title}
            onChangeText={(title) => update({ title })}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="call the bank"
            placeholderTextColor={c.outline}
            cursorColor={c.primary}
            selectionColor={selectionColor}
            maxLength={MAX_TITLE_LENGTH}
            autoFocus={!task}
            autoCapitalize="none"
            multiline
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
            accessibilityLabel="Task"
            style={[
              typeScale.displaySmall,
              styles.sentence,
              styles.blank,
              { color: c.primary, borderBottomColor: error ? c.error : focused ? c.primary : c.outlineVariant },
            ]}
          />
          <M3Text variant="displaySmall" color={c.primary} style={styles.sentence}>
            {duePhrase(form.dueDate, today)}
            {form.dueMinutes !== null && ` at ${formatTimeOfDay(form.dueMinutes)}`}
          </M3Text>
        </View>

        <View style={styles.section}>
          <View style={styles.chips}>
            <Chip label="Someday" selected={form.dueDate === null} onPress={() => update({ dueDate: null, dueMinutes: null })} />
            <Chip label="Today" selected={form.dueDate === today} onPress={() => update({ dueDate: today })} />
            <Chip label="Tomorrow" selected={form.dueDate === tomorrow} onPress={() => update({ dueDate: tomorrow })} />
            <Chip label="Pick a date" selected={picked} onPress={() => setDialog('date')} />
          </View>
          {form.dueDate !== null && (
            <View style={styles.chips}>
              <Chip label="Any time" selected={!timed} onPress={() => update({ dueMinutes: null })} />
              <Chip label={timed ? 'Change time' : 'Pick a time'} selected={timed} onPress={() => setDialog('time')} />
            </View>
          )}
          {timed && <ReminderNote past={isTimePast(form, now)} allowed={allowed} />}
        </View>

        <TextInput
          value={form.note}
          onChangeText={(note) => update({ note })}
          placeholder="Add a note"
          placeholderTextColor={c.onSurfaceVariant}
          cursorColor={c.primary}
          selectionColor={selectionColor}
          maxLength={MAX_NOTE_LENGTH}
          multiline
          accessibilityLabel="Note"
          style={[typeScale.bodyLarge, styles.note, { color: c.onSurface, backgroundColor: c.surfaceContainer }]}
        />

        {error && (
          <M3Text variant="bodyMedium" color={c.error} accessibilityLiveRegion="polite">
            {error}
          </M3Text>
        )}

        <View style={styles.actions}>
          <Pressable
            onPress={save}
            disabled={saving}
            accessibilityRole="button"
            android_ripple={{ color: c.onPrimary, foreground: true }}
            style={[styles.button, { backgroundColor: c.primary }]}>
            <M3Text variant="labelLarge" color={c.onPrimary} style={styles.buttonLabel}>
              {task ? 'Save' : 'Add task'}
            </M3Text>
          </Pressable>
          {task && (
            <Pressable
              onPress={() => setDialog('delete')}
              accessibilityRole="button"
              android_ripple={{ color: c.error, foreground: true }}
              style={styles.button}>
              <M3Text variant="labelLarge" color={c.error} style={styles.buttonLabel}>
                Delete
              </M3Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      {dialog === 'date' && (
        <M3Host matchContents>
          <DatePickerDialog
            initialDate={localDateToPickerValue(form.dueDate ?? today)}
            confirmButtonLabel="Set"
            onDateSelected={(d) => {
              close();
              update({ dueDate: pickerValueToLocalDate(d) });
            }}
            onDismissRequest={close}
          />
        </M3Host>
      )}
      {dialog === 'time' && (
        <M3Host matchContents>
          <TimePickerDialog
            initialDate={timeStart.toISOString()}
            variant="input"
            showVariantToggle
            confirmButtonLabel="Set"
            onDateSelected={pickTime}
            onDismissRequest={close}
          />
        </M3Host>
      )}
      {dialog === 'delete' && (
        <M3Host matchContents>
          <AlertDialog onDismissRequest={close}>
            <AlertDialog.Title>
              <ComposeText>Delete this task?</ComposeText>
            </AlertDialog.Title>
            <AlertDialog.Text>
              <ComposeText>It cannot be undone.</ComposeText>
            </AlertDialog.Text>
            <AlertDialog.ConfirmButton>
              <TextButton onClick={remove}>
                <ComposeText>Delete</ComposeText>
              </TextButton>
            </AlertDialog.ConfirmButton>
            <AlertDialog.DismissButton>
              <TextButton onClick={close}>
                <ComposeText>Cancel</ComposeText>
              </TextButton>
            </AlertDialog.DismissButton>
          </AlertDialog>
        </M3Host>
      )}
    </View>
  );
}

/** Whether the chosen time will actually remind, and how to fix it when notifications are off. */
function ReminderNote({ past, allowed }: { past: boolean; allowed: boolean }) {
  const c = usePalette();
  if (past || allowed) {
    return (
      <M3Text variant="bodyMedium" color={c.onSurfaceVariant}>
        {past ? "That time has passed, so there won't be a reminder" : "You'll get a reminder then"}
      </M3Text>
    );
  }
  return (
    <Pressable onPress={() => Linking.openSettings()} accessibilityRole="button" hitSlop={12}>
      <M3Text variant="bodyMedium" color={c.error}>
        Notifications are off for Streak, so this can&apos;t remind you. Tap to open Android settings
      </M3Text>
    </Pressable>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      android_ripple={{ color: c.onSurface, foreground: true }}
      style={[
        styles.chip,
        { borderColor: selected ? c.secondaryContainer : c.outlineVariant },
        selected && { backgroundColor: c.secondaryContainer },
      ]}>
      <M3Text variant="labelLarge" color={selected ? c.onSecondaryContainer : c.onSurfaceVariant}>
        {label}
      </M3Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 24, paddingTop: 8, gap: 32, flexGrow: 1 },
  sentenceBlock: { gap: 8 },
  sentence: { fontWeight: '400' },
  blank: { borderBottomWidth: 2, paddingVertical: 4, paddingHorizontal: 0 },
  section: { gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { height: 40, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 1, justifyContent: 'center', overflow: 'hidden' },
  note: { minHeight: 96, borderRadius: radius.lg, padding: 16, textAlignVertical: 'top' },
  actions: { marginTop: 'auto', gap: 8 },
  button: { height: 56, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  buttonLabel: { fontSize: 16 },
});
