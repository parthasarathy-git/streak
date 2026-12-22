import {
  DatePickerDialog,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Text as ComposeText,
  TimePickerDialog,
} from '@expo/ui/jetpack-compose';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icons';
import { createHabit } from '@/lib/db';
import {
  combineDateAndTime,
  defaultHabitForm,
  formToNewHabit,
  localDateToPickerValue,
  MAX_NAME_LENGTH,
  pickerValueToLocalDate,
  type HabitForm,
} from '@/lib/habit-form';
import { captureMoment, type LocalDate } from '@/lib/streak';
import { M3Host, M3Text, radius, type as typeScale, usePalette } from '@/theme/m3';

/** Material 3 segmented buttons (native Android). */
function Segmented<T extends string>(props: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <M3Host matchContents={{ vertical: true }} style={styles.fullWidth}>
      <SingleChoiceSegmentedButtonRow>
        {props.options.map((o) => (
          <SegmentedButton key={o.value} selected={props.value === o.value} onClick={() => props.onChange(o.value)}>
            <SegmentedButton.Label>
              <ComposeText>{o.label}</ComposeText>
            </SegmentedButton.Label>
          </SegmentedButton>
        ))}
      </SingleChoiceSegmentedButtonRow>
    </M3Host>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const c = usePalette();
  return (
    <View style={styles.field}>
      <M3Text variant="labelLarge" color={c.onSurfaceVariant}>
        {label}
      </M3Text>
      {children}
    </View>
  );
}

const formatStart = (utc: number) =>
  new Date(utc).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function NewHabitScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const c = usePalette();
  const insets = useSafeAreaInsets();

  const [form, setForm] = useState<HabitForm>(defaultHabitForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [focused, setFocused] = useState(false);
  // Quit start picker: first a date dialog, then a time dialog.
  // `initial` is the moment the pickers open on, captured when they're opened (render must stay pure).
  const [picker, setPicker] = useState<{ step: 'date'; initial: number } | { step: 'time'; initial: number; date: LocalDate } | null>(null);

  const update = (patch: Partial<HabitForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError(null);
  };

  const save = async () => {
    const result = formToNewHabit(form, captureMoment());
    if (!result.ok) return setError(result.error);
    setSaving(true);
    try {
      await createHabit(db, result.habit, captureMoment());
      router.back();
    } catch (e) {
      setSaving(false);
      setError(`Couldn't save the habit. ${e instanceof Error ? e.message : ''}`.trim());
    }
  };

  const quitStartUtc = form.quitStart === 'now' ? null : form.quitStart;
  const openPicker = () => setPicker({ step: 'date', initial: quitStartUtc ?? Date.now() });

  return (
    <View style={[styles.container, { backgroundColor: c.surface }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <Field label="Name">
          <TextInput
            value={form.name}
            onChangeText={(name) => update({ name })}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={form.type === 'build' ? 'Read 10 pages' : 'Sugar'}
            placeholderTextColor={c.onSurfaceVariant}
            cursorColor={c.primary}
            selectionColor={c.primaryContainer}
            maxLength={MAX_NAME_LENGTH}
            autoFocus
            autoCapitalize="sentences"
            returnKeyType="done"
            style={[
              typeScale.bodyLarge,
              styles.input,
              {
                color: c.onSurface,
                backgroundColor: c.surfaceContainerHighest,
                borderBottomColor: error ? c.error : focused ? c.primary : c.onSurfaceVariant,
                borderBottomWidth: focused || error ? 2 : 1,
              },
            ]}
          />
        </Field>

        <Field label="I want to">
          <Segmented
            options={[
              { value: 'build', label: 'Build a habit' },
              { value: 'quit', label: 'Quit a habit' },
            ]}
            value={form.type}
            onChange={(type) => update({ type })}
          />
        </Field>

        {form.type === 'build' ? (
          <Field label="How often">
            <Segmented
              options={[
                { value: 'daily', label: 'Every day' },
                { value: 'weekly', label: 'Times a week' },
              ]}
              value={form.frequency}
              onChange={(frequency) => update({ frequency })}
            />
            {form.frequency === 'weekly' && (
              <View style={styles.stepper}>
                <StepButton
                  icon="remove"
                  label="Fewer times a week"
                  disabled={form.timesPerWeek <= 1}
                  onPress={() => update({ timesPerWeek: form.timesPerWeek - 1 })}
                />
                <M3Text variant="titleLarge" color={c.onSurface} style={styles.stepValue}>
                  {`${form.timesPerWeek}× a week`}
                </M3Text>
                <StepButton
                  icon="add"
                  label="More times a week"
                  disabled={form.timesPerWeek >= 6}
                  onPress={() => update({ timesPerWeek: form.timesPerWeek + 1 })}
                />
              </View>
            )}
          </Field>
        ) : (
          <Field label="Started">
            <Segmented
              options={[
                { value: 'now', label: 'Right now' },
                { value: 'earlier', label: 'Earlier' },
              ]}
              value={form.quitStart === 'now' ? 'now' : 'earlier'}
              onChange={(v) => (v === 'now' ? update({ quitStart: 'now' }) : openPicker())}
            />
            {quitStartUtc !== null && (
              <Pressable onPress={openPicker} accessibilityRole="button" accessibilityLabel="Change start time" style={styles.startRow}>
                <M3Text variant="bodyMedium" color={c.onSurfaceVariant}>
                  {formatStart(quitStartUtc)}
                </M3Text>
                <M3Text variant="labelLarge" color={c.primary}>
                  Change
                </M3Text>
              </Pressable>
            )}
          </Field>
        )}

        {error && (
          <M3Text variant="bodyMedium" color={c.error} accessibilityLiveRegion="polite">
            {error}
          </M3Text>
        )}

        <Pressable
          onPress={save}
          disabled={saving}
          accessibilityRole="button"
          android_ripple={{ color: c.onPrimary, foreground: true }}
          style={[styles.save, { backgroundColor: c.primary, opacity: saving ? 0.6 : 1 }]}>
          <M3Text variant="labelLarge" color={c.onPrimary} style={styles.saveLabel}>
            {saving ? 'Saving' : 'Save habit'}
          </M3Text>
        </Pressable>
      </ScrollView>

      {picker?.step === 'date' && (
        <M3Host matchContents>
          <DatePickerDialog
            initialDate={localDateToPickerValue(captureMoment(new Date(picker.initial)).localDate)}
            confirmButtonLabel="Next"
            onDateSelected={(d) => setPicker({ step: 'time', initial: picker.initial, date: pickerValueToLocalDate(d) })}
            onDismissRequest={() => setPicker(null)}
          />
        </M3Host>
      )}
      {picker?.step === 'time' && (
        <M3Host matchContents>
          <TimePickerDialog
            initialDate={new Date(picker.initial).toISOString()}
            onDateSelected={(t) => {
              update({ quitStart: combineDateAndTime(picker.date, t).getTime() });
              setPicker(null);
            }}
            onDismissRequest={() => setPicker(null)}
          />
        </M3Host>
      )}
    </View>
  );
}

function StepButton({ icon, label, disabled, onPress }: { icon: IconName; label: string; disabled: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      android_ripple={{ color: c.onSecondaryContainer, foreground: true }}
      style={[styles.stepButton, { backgroundColor: c.secondaryContainer, opacity: disabled ? 0.38 : 1 }]}>
      <Icon name={icon} color={c.onSecondaryContainer} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 28 },
  field: { gap: 12 },
  fullWidth: { width: '100%' },
  input: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  stepValue: { minWidth: 120, textAlign: 'center', fontVariant: ['tabular-nums'] },
  startRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 },
  save: { height: 56, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  saveLabel: { fontSize: 16 },
});
