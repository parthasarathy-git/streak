import {
  CircularWavyProgressIndicator,
  DatePickerDialog,
  TimePickerDialog,
} from "@expo/ui/jetpack-compose";
import { size } from "@expo/ui/jetpack-compose/modifiers";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MorphingCookie } from "@/components/morphing-cookie";
import { useNow } from "@/hooks/use-now";
import { createHabit } from "@/lib/db";
import { formatElapsed, untilNextDay } from "@/lib/format";
import {
  chainCount,
  chainToForm,
  combineDateAndTime,
  defaultHabitForm,
  formToNewHabit,
  frequencyPhrase,
  localDateToPickerValue,
  MAX_NAME_LENGTH,
  pickerValueToLocalDate,
  type HabitForm,
} from "@/lib/habit-form";
import { captureMoment, type LocalDate } from "@/lib/streak";
import { motion } from "@/theme/motion";
import {
  M3Host,
  M3Text,
  radius,
  type as typeScale,
  usePalette,
} from "@/theme/m3";

const LINK = 40;
const RING = 168;
const SAVE_HEIGHT = 56;
// Material "unfold_more" (Apache 2.0): marks the verb as switchable.
const SWAP_PATH =
  "M12 5.83L15.17 9l1.41-1.41L12 3 7.41 7.59 8.83 9 12 5.83zm0 12.34L8.83 15l-1.41 1.41L12 21l4.59-4.59L15.17 15 12 18.17z";

const formatStart = (utc: number) =>
  new Date(utc).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

type Phase = "editing" | "saving" | "linked";

/**
 * New habit as a pledge: one sentence with blanks to fill. "I will / read 10 pages / 3 days a week".
 * Build habits set how often by filling links of a 7-link chain.
 */
export default function NewHabitScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const [now] = useNow();

  // The FAB menu opens this screen as "I will…" or "I'm quitting…".
  const { type } = useLocalSearchParams<{ type?: string }>();
  const [form, setForm] = useState<HabitForm>({
    ...defaultHabitForm,
    type: type === "quit" ? "quit" : "build",
  });
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [phase, setPhase] = useState<Phase>("editing");
  // `initial` is captured when the pickers open, so render stays pure.
  const [picker, setPicker] = useState<
    | { step: "date"; initial: number }
    | { step: "time"; initial: number; date: LocalDate }
    | null
  >(null);

  const update = (patch: Partial<HabitForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError(null);
  };

  const isBuild = form.type === "build";
  const filled = chainCount(form);
  const quitStartUtc = form.quitStart === "now" ? null : form.quitStart;
  const openPicker = () =>
    setPicker({ step: "date", initial: quitStartUtc ?? Date.now() });

  // The save moment: the button fades out and a cookie takes its place, then the screen closes.
  const buttonOpacity = useSharedValue(1);
  const buttonStyle = useAnimatedStyle(() => ({
    opacity: buttonOpacity.get(),
  }));
  useEffect(() => {
    if (phase !== "saving") return;
    const frame = requestAnimationFrame(() => setPhase("linked"));
    return () => cancelAnimationFrame(frame);
  }, [phase]);
  useEffect(() => {
    if (phase !== "linked") return;
    Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm);
    const timer = setTimeout(() => router.back(), 650);
    return () => clearTimeout(timer);
  }, [phase, router]);

  const save = async () => {
    const result = formToNewHabit(form, captureMoment());
    if (!result.ok) {
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject);
      return setError(result.error);
    }
    try {
      await createHabit(db, result.habit, captureMoment());
      buttonOpacity.set(withTiming(0, { duration: motion.exitMs }));
      setPhase("saving");
    } catch (e) {
      setError(
        `Couldn't save the habit. ${e instanceof Error ? e.message : ""}`.trim(),
      );
    }
  };

  const elapsed =
    quitStartUtc === null ? 0 : Math.max(0, now.utc - quitStartUtc);

  return (
    <View style={[styles.container, { backgroundColor: c.surface }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 24 },
        ]}
      >
        {/* The pledge */}
        <View style={styles.pledge}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              update({ type: isBuild ? "quit" : "build" });
            }}
            accessibilityRole="button"
            accessibilityLabel={
              isBuild
                ? "Building a habit. Switch to quitting"
                : "Quitting a habit. Switch to building"
            }
            style={styles.verb}
          >
            <M3Text
              variant="displaySmall"
              color={c.onSurface}
              style={styles.sentence}
            >
              {isBuild ? "I will" : "I'm quitting"}
            </M3Text>
            <Svg width={28} height={28} viewBox="0 0 24 24">
              <Path d={SWAP_PATH} fill={c.primary} />
            </Svg>
          </Pressable>

          <TextInput
            value={form.name}
            onChangeText={(name) => update({ name })}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={isBuild ? "read 10 pages" : "sugar"}
            placeholderTextColor={c.outline}
            cursorColor={c.primary}
            selectionColor={c.primaryContainer}
            maxLength={MAX_NAME_LENGTH}
            autoFocus
            autoCapitalize="none"
            multiline
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
            accessibilityLabel="Habit name"
            style={[
              typeScale.displaySmall,
              styles.sentence,
              styles.blank,
              {
                color: c.primary,
                borderBottomColor: error
                  ? c.error
                  : focused
                    ? c.primary
                    : c.outlineVariant,
              },
            ]}
          />

          {isBuild ? (
            <M3Text
              variant="displaySmall"
              color={c.primary}
              style={styles.sentence}
            >
              {frequencyPhrase(filled)}
            </M3Text>
          ) : (
            <Pressable
              onPress={openPicker}
              accessibilityRole="button"
              accessibilityLabel="Change when you started"
            >
              <M3Text
                variant="displaySmall"
                color={c.primary}
                style={[
                  styles.sentence,
                  styles.blank,
                  { borderBottomColor: c.outlineVariant },
                ]}
              >
                {quitStartUtc === null
                  ? "starting now"
                  : `since ${formatStart(quitStartUtc)}`}
              </M3Text>
            </Pressable>
          )}
        </View>

        {/* The bright element: the chain for build habits, the clock for quit habits */}
        {isBuild ? (
          <View style={styles.section}>
            <View style={styles.chain}>
              {Array.from({ length: 7 }, (_, i) => (
                <Pressable
                  key={i}
                  onPress={() => {
                    Haptics.selectionAsync();
                    update(chainToForm(i + 1));
                  }}
                  hitSlop={4}
                  accessibilityRole="button"
                  accessibilityLabel={frequencyPhrase(i + 1)}
                  accessibilityState={{ selected: i + 1 === filled }}
                >
                  <MorphingCookie
                    done={i < filled}
                    size={LINK}
                    from={c.surfaceContainerHighest}
                    to={c.primary}
                  />
                </Pressable>
              ))}
            </View>
            <M3Text variant="bodyMedium" color={c.onSurfaceVariant}>
              Tap the links to set how often
            </M3Text>
          </View>
        ) : (
          <View style={[styles.section, styles.clock]}>
            <View style={styles.ring}>
              <M3Host matchContents>
                <CircularWavyProgressIndicator
                  progress={untilNextDay(elapsed).progress}
                  color={c.primary}
                  trackColor={c.surfaceContainerHighest}
                  waveSpeed={0}
                  modifiers={[size(RING, RING)]}
                />
              </M3Host>
              <View style={styles.ringLabel} pointerEvents="none">
                <M3Text
                  variant="headlineMedium"
                  color={c.onSurface}
                  style={styles.tabular}
                >
                  {formatElapsed(elapsed)}
                </M3Text>
              </View>
            </View>
            <M3Text
              variant="bodyMedium"
              color={c.onSurfaceVariant}
              style={styles.centerText}
            >
              {quitStartUtc === null
                ? "Your clock starts at zero. Tap the start time if you quit earlier."
                : "Already clean. The clock keeps counting from here."}
            </M3Text>
          </View>
        )}

        {error && (
          <M3Text
            variant="bodyMedium"
            color={c.error}
            accessibilityLiveRegion="polite"
          >
            {error}
          </M3Text>
        )}

        {/* Save, which becomes the first link of the chain */}
        <View style={styles.saveSlot}>
          <Animated.View style={[StyleSheet.absoluteFill, buttonStyle]}>
            <Pressable
              onPress={save}
              disabled={phase !== "editing"}
              accessibilityRole="button"
              android_ripple={{ color: c.onPrimary, foreground: true }}
              style={[styles.save, { backgroundColor: c.primary }]}
            >
              <M3Text
                variant="labelLarge"
                color={c.onPrimary}
                style={styles.saveLabel}
              >
                {isBuild ? "Start the chain" : "Start the clock"}
              </M3Text>
            </Pressable>
          </Animated.View>
          {phase !== "editing" && <SaveCookie done={phase === "linked"} />}
        </View>
      </ScrollView>

      {picker?.step === "date" && (
        <M3Host matchContents>
          <DatePickerDialog
            initialDate={localDateToPickerValue(
              captureMoment(new Date(picker.initial)).localDate,
            )}
            confirmButtonLabel="Next"
            onDateSelected={(d) =>
              setPicker({
                step: "time",
                initial: picker.initial,
                date: pickerValueToLocalDate(d),
              })
            }
            onDismissRequest={() => setPicker(null)}
          />
        </M3Host>
      )}
      {picker?.step === "time" && (
        <M3Host matchContents>
          <TimePickerDialog
            initialDate={new Date(picker.initial).toISOString()}
            onDateSelected={(t) => {
              update({
                quitStart: combineDateAndTime(picker.date, t).getTime(),
              });
              setPicker(null);
            }}
            onDismissRequest={() => setPicker(null)}
          />
        </M3Host>
      )}
    </View>
  );
}

/** The first link: grows in where the button was and morphs into a checked cookie. */
function SaveCookie({ done }: { done: boolean }) {
  const c = usePalette();
  const scale = useSharedValue(0.6);
  useEffect(() => {
    scale.set(withSpring(1, motion.spatial));
  }, [scale]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));
  return (
    <Animated.View
      style={[styles.saveCookie, style]}
      accessibilityLiveRegion="polite"
      accessibilityLabel="Saved"
    >
      <MorphingCookie
        done={done}
        size={72}
        from={c.primary}
        to={c.primary}
        check={{ from: c.onPrimary, to: c.onPrimary }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 8, gap: 40, flexGrow: 1 },
  pledge: { gap: 8 },
  sentence: { fontWeight: "400" },
  verb: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    minHeight: 48,
  },
  blank: { borderBottomWidth: 2, paddingVertical: 4, paddingHorizontal: 0 },
  section: { gap: 16 },
  chain: { flexDirection: "row", justifyContent: "space-between" },
  clock: { alignItems: "center" },
  ring: { width: RING, height: RING },
  ringLabel: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  tabular: { fontVariant: ["tabular-nums"] },
  centerText: { textAlign: "center", maxWidth: 280 },
  saveSlot: { height: 72, justifyContent: "center", marginTop: "auto" },
  save: {
    height: SAVE_HEIGHT,
    marginTop: 8,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  saveLabel: { fontSize: 16 },
  saveCookie: { position: "absolute", alignSelf: "center" },
});
