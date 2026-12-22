import {
  DatePickerDialog,
  Host,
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

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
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

/** Material 3 segmented buttons (native Android). Must sit inside a <Host>. */
function Segmented<T extends string>(props: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <Host matchContents={{ vertical: true }} style={styles.fullWidth}>
      <SingleChoiceSegmentedButtonRow>
        {props.options.map((o) => (
          <SegmentedButton key={o.value} selected={props.value === o.value} onClick={() => props.onChange(o.value)}>
            <SegmentedButton.Label>
              <ComposeText>{o.label}</ComposeText>
            </SegmentedButton.Label>
          </SegmentedButton>
        ))}
      </SingleChoiceSegmentedButtonRow>
    </Host>
  );
}

function Label({ children }: { children: string }) {
  return (
    <ThemedText type="smallBold" themeColor="textSecondary">
      {children}
    </ThemedText>
  );
}

const formatStart = (utc: number) =>
  new Date(utc).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function NewHabitScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [form, setForm] = useState<HabitForm>(defaultHabitForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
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
    <ThemedView style={styles.container}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}>
        <View style={styles.field}>
          <Label>Name</Label>
          <TextInput
            value={form.name}
            onChangeText={(name) => update({ name })}
            placeholder={form.type === 'build' ? 'e.g. Read 10 pages' : 'e.g. Sugar'}
            placeholderTextColor={theme.textSecondary}
            maxLength={MAX_NAME_LENGTH}
            autoFocus
            autoCapitalize="sentences"
            returnKeyType="done"
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
        </View>

        <View style={styles.field}>
          <Label>I want to</Label>
          <Segmented
            options={[
              { value: 'build', label: 'Build a habit' },
              { value: 'quit', label: 'Quit a habit' },
            ]}
            value={form.type}
            onChange={(type) => update({ type })}
          />
        </View>

        {form.type === 'build' ? (
          <View style={styles.field}>
            <Label>How often</Label>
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
                <StepButton label="−" disabled={form.timesPerWeek <= 1} onPress={() => update({ timesPerWeek: form.timesPerWeek - 1 })} />
                <ThemedText style={styles.stepValue}>{form.timesPerWeek}× a week</ThemedText>
                <StepButton label="+" disabled={form.timesPerWeek >= 6} onPress={() => update({ timesPerWeek: form.timesPerWeek + 1 })} />
              </View>
            )}
          </View>
        ) : (
          <View style={styles.field}>
            <Label>Started</Label>
            <Segmented
              options={[
                { value: 'now', label: 'Right now' },
                { value: 'earlier', label: 'Earlier' },
              ]}
              value={form.quitStart === 'now' ? 'now' : 'earlier'}
              onChange={(v) => (v === 'now' ? update({ quitStart: 'now' }) : openPicker())}
            />
            {quitStartUtc !== null && (
              <Pressable onPress={openPicker} accessibilityRole="button">
                <ThemedText type="small" themeColor="textSecondary">
                  {formatStart(quitStartUtc)} · <ThemedText type="smallBold" style={{ color: theme.accent }}>Change</ThemedText>
                </ThemedText>
              </Pressable>
            )}
          </View>
        )}

        {error && (
          <ThemedText type="small" style={{ color: theme.danger }} accessibilityLiveRegion="polite">
            {error}
          </ThemedText>
        )}

        <Pressable
          onPress={save}
          disabled={saving}
          accessibilityRole="button"
          android_ripple={{ color: 'rgba(255,255,255,0.3)' }}
          style={[styles.save, { backgroundColor: theme.accent, opacity: saving ? 0.6 : 1 }]}>
          <ThemedText type="smallBold" style={{ color: theme.onAccent, fontSize: 16 }}>
            {saving ? 'Saving…' : 'Save habit'}
          </ThemedText>
        </Pressable>
      </ScrollView>

      {picker?.step === 'date' && (
        <Host matchContents>
          <DatePickerDialog
            initialDate={localDateToPickerValue(captureMoment(new Date(picker.initial)).localDate)}
            confirmButtonLabel="Next"
            onDateSelected={(d) => setPicker({ step: 'time', initial: picker.initial, date: pickerValueToLocalDate(d) })}
            onDismissRequest={() => setPicker(null)}
          />
        </Host>
      )}
      {picker?.step === 'time' && (
        <Host matchContents>
          <TimePickerDialog
            initialDate={new Date(picker.initial).toISOString()}
            onDateSelected={(t) => {
              update({ quitStart: combineDateAndTime(picker.date, t).getTime() });
              setPicker(null);
            }}
            onDismissRequest={() => setPicker(null)}
          />
        </Host>
      )}
    </ThemedView>
  );
}

function StepButton({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label === '+' ? 'More times a week' : 'Fewer times a week'}
      style={[styles.stepButton, { backgroundColor: theme.backgroundElement, opacity: disabled ? 0.4 : 1 }]}>
      <ThemedText style={styles.stepLabel}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.four },
  field: { gap: Spacing.two },
  fullWidth: { width: '100%' },
  input: { borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, fontSize: 16 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, marginTop: Spacing.one },
  stepButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stepLabel: { fontSize: 22, lineHeight: 26 },
  stepValue: { minWidth: 96, textAlign: 'center', fontVariant: ['tabular-nums'] },
  save: { borderRadius: 28, paddingVertical: Spacing.three, alignItems: 'center', overflow: 'hidden' },
});
