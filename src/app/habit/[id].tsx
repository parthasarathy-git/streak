import {
  AlertDialog,
  LinearWavyProgressIndicator,
  Text as ComposeText,
  TextButton,
} from "@expo/ui/jetpack-compose";
import { fillMaxWidth } from "@expo/ui/jetpack-compose/modifiers";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CheckButton } from "@/components/check-button";
import { GroupedList, ListRow } from "@/components/grouped-list";
import { plural } from "@/components/habit-rows";
import { MonthCalendar } from "@/components/month-calendar";
import { useHabitActions } from "@/hooks/use-habit-actions";
import {
  useHabitWithStats,
  type HabitWithStats,
} from "@/hooks/use-habits-with-stats";
import { monthOf, type YearMonth } from "@/lib/calendar";
import { archiveHabit, deleteHabit, renameHabit, restoreHabit } from "@/lib/db";
import { formatElapsed, targetLabel, untilNextDay } from "@/lib/format";
import { MAX_NAME_LENGTH, toHabitName } from "@/lib/habit-form";
import { captureMoment } from "@/lib/streak";
import {
  M3Host,
  M3Text,
  radius,
  type as typeScale,
  usePalette,
} from "@/theme/m3";

type Confirm = "archive" | "delete" | null;

export default function HabitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { item, now, weekStartsOn, reload } = useHabitWithStats(id);
  const { toggleDay, slip, tell, overlay } = useHabitActions({
    reload,
    snackbarBottom: insets.bottom + 16,
  });
  const [month, setMonth] = useState<YearMonth | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  // The name being edited in place, or null when not renaming.
  const [draftName, setDraftName] = useState<string | null>(null);

  if (item === undefined)
    return <View style={[styles.container, { backgroundColor: c.surface }]} />;
  if (item === null) {
    return (
      <View
        style={[
          styles.container,
          styles.center,
          { backgroundColor: c.surface },
        ]}
      >
        <M3Text variant="bodyLarge" color={c.onSurfaceVariant}>
          This habit no longer exists
        </M3Text>
      </View>
    );
  }

  const { habit } = item;
  const archived = habit.archivedUtc !== null;

  const manage = async (action: Exclude<Confirm, null>) => {
    setConfirm(null);
    if (action === "archive") await archiveHabit(db, habit.id, captureMoment());
    else await deleteHabit(db, habit.id);
    router.back();
  };

  const restore = async () => {
    await restoreHabit(db, habit.id);
    await reload();
    tell(`${habit.name} is back on Today`);
  };

  const commitName = async () => {
    if (draftName === null) return;
    const name = toHabitName(draftName);
    setDraftName(null);
    if (!name) return tell("A habit needs a name");
    if (name === habit.name) return;
    await renameHabit(db, habit.id, name);
    await reload();
  };

  const archivedOn = archived
    ? new Date(habit.archivedUtc!).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

  return (
    <View style={[styles.container, { backgroundColor: c.surface }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
      >
        <View style={styles.titleBlock}>
          {draftName === null ? (
            <Pressable
              onPress={() => setDraftName(habit.name)}
              accessibilityRole="button"
              accessibilityHint="Rename"
            >
              <M3Text
                variant="headlineMedium"
                color={c.onSurface}
                accessibilityRole="header"
              >
                {habit.name}
              </M3Text>
            </Pressable>
          ) : (
            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              onSubmitEditing={commitName}
              onBlur={commitName}
              autoFocus
              selectTextOnFocus
              maxLength={MAX_NAME_LENGTH}
              cursorColor={c.primary}
              selectionColor={c.primaryContainer}
              returnKeyType="done"
              accessibilityLabel="Habit name"
              style={[
                typeScale.headlineMedium,
                styles.nameInput,
                { color: c.primary, borderBottomColor: c.primary },
              ]}
            />
          )}
          <M3Text variant="bodyLarge" color={c.onSurfaceVariant}>
            {archived
              ? `Archived ${archivedOn}`
              : habit.type === "quit"
                ? "Quitting"
                : targetLabel(habit)}
          </M3Text>
        </View>

        {item.kind === "build" ? (
          <>
            <View style={styles.heroRow}>
              <View style={styles.flex}>
                <M3Text variant="displayLarge" color={c.onSurface}>
                  {item.stats.current}
                </M3Text>
                <M3Text variant="titleMedium" color={c.onSurfaceVariant}>
                  {`${plural(item.stats.current, item.stats.unit)} in a row`}
                </M3Text>
              </View>
              {!archived && (
                <CheckButton
                  size={88}
                  done={item.stats.doneToday}
                  label={
                    item.stats.doneToday
                      ? "Checked in today. Tap to remove"
                      : "Check in for today"
                  }
                  onPress={() =>
                    toggleDay(item.habit, item.events, now.localDate)
                  }
                />
              )}
            </View>
            <Stats
              tiles={[
                {
                  label: "Best chain",
                  value: `${item.stats.best} ${plural(item.stats.best, item.stats.unit)}`,
                },
                {
                  label: "In total",
                  value: `${item.stats.totalDays} ${plural(item.stats.totalDays, "day")}`,
                },
              ]}
            />
            <MonthCalendar
              habit={item.habit}
              events={item.events}
              now={now}
              weekStartsOn={weekStartsOn}
              month={month ?? monthOf(now.localDate)}
              onChangeMonth={setMonth}
              onPressDay={(date) => toggleDay(item.habit, item.events, date)}
              readOnly={archived}
            />
          </>
        ) : (
          <QuitSection
            item={item}
            onSlip={
              archived
                ? undefined
                : () => slip(item.habit, item.stats.currentMs)
            }
          />
        )}

        <GroupedList title="Manage">
          <ListRow
            title="Rename"
            supporting={habit.name}
            onPress={() => setDraftName(habit.name)}
          />
          {archived ? (
            <ListRow
              title="Restore"
              supporting="Put it back on Today with its history"
              titleColor={c.primary}
              onPress={restore}
            />
          ) : (
            <ListRow
              title="Archive"
              supporting="Hide it from Today and keep its history"
              onPress={() => setConfirm("archive")}
            />
          )}
          <ListRow
            title="Delete"
            supporting="Remove it and all its history"
            titleColor={c.error}
            onPress={() => setConfirm("delete")}
          />
        </GroupedList>
      </ScrollView>

      {overlay}

      {confirm && (
        <M3Host matchContents>
          <AlertDialog onDismissRequest={() => setConfirm(null)}>
            <AlertDialog.Title>
              <ComposeText>
                {confirm === "archive"
                  ? `Archive ${habit.name}?`
                  : `Delete ${habit.name}?`}
              </ComposeText>
            </AlertDialog.Title>
            <AlertDialog.Text>
              <ComposeText>
                {confirm === "archive"
                  ? "It leaves Today. Its check-ins, slips and best streak are kept."
                  : "This removes the habit and every check-in and slip. It cannot be undone."}
              </ComposeText>
            </AlertDialog.Text>
            <AlertDialog.ConfirmButton>
              <TextButton onClick={() => manage(confirm)}>
                <ComposeText>
                  {confirm === "archive" ? "Archive" : "Delete"}
                </ComposeText>
              </TextButton>
            </AlertDialog.ConfirmButton>
            <AlertDialog.DismissButton>
              <TextButton onClick={() => setConfirm(null)}>
                <ComposeText>Cancel</ComposeText>
              </TextButton>
            </AlertDialog.DismissButton>
          </AlertDialog>
        </M3Host>
      )}
    </View>
  );
}

function QuitSection({
  item,
  onSlip,
}: {
  item: Extract<HabitWithStats, { kind: "quit" }>;
  onSlip?: () => void;
}) {
  const c = usePalette();
  const { stats } = item;
  const next = untilNextDay(stats.currentMs);
  const slips = item.events.filter((e) => e.kind === "slip").reverse();

  return (
    <>
      <View style={styles.quitHero}>
        <M3Text variant="displayLarge" color={c.onSurface}>
          {formatElapsed(stats.currentMs)}
        </M3Text>
        <M3Text variant="titleMedium" color={c.onSurfaceVariant}>
          clean
        </M3Text>
        <View style={styles.progress}>
          <M3Host matchContents={{ vertical: true }} style={styles.fullWidth}>
            <LinearWavyProgressIndicator
              progress={next.progress}
              color={c.primary}
              trackColor={c.surfaceContainerHighest}
              waveSpeed={0}
              modifiers={[fillMaxWidth()]}
            />
          </M3Host>
          <M3Text variant="labelMedium" color={c.onSurfaceVariant}>
            {next.label}
          </M3Text>
        </View>
        {onSlip && (
          <Pressable
            onPress={onSlip}
            accessibilityRole="button"
            android_ripple={{ color: c.onSecondaryContainer, foreground: true }}
            style={[
              styles.tonalButton,
              { backgroundColor: c.secondaryContainer },
            ]}
          >
            <M3Text
              variant="labelLarge"
              color={c.onSecondaryContainer}
              style={styles.buttonLabel}
            >
              Log slip
            </M3Text>
          </Pressable>
        )}
      </View>

      <Stats
        tiles={[
          { label: "Best run", value: formatElapsed(stats.bestMs) },
          { label: "Clean days", value: String(stats.totalDays) },
        ]}
      />

      {slips.length > 0 && (
        <GroupedList title={`${slips.length} ${plural(slips.length, "slip")}`}>
          {slips.slice(0, 20).map((s) => (
            <ListRow
              key={s.id}
              style={styles.slipRow}
              title={new Date(s.utc).toLocaleString(undefined, {
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "numeric",
                minute: "2-digit",
              })}
            />
          ))}
        </GroupedList>
      )}
    </>
  );
}

/** Stat tiles: a label and a figure, nothing else. */
function Stats({ tiles }: { tiles: { label: string; value: string }[] }) {
  const c = usePalette();
  return (
    <View style={styles.stats}>
      {tiles.map((t) => (
        <View
          key={t.label}
          style={[styles.tile, { backgroundColor: c.surfaceContainer }]}
        >
          <M3Text variant="bodyMedium" color={c.onSurfaceVariant}>
            {t.label}
          </M3Text>
          <M3Text
            variant="headlineSmall"
            color={c.onSurface}
            style={styles.tabular}
          >
            {t.value}
          </M3Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: 16, paddingTop: 8, gap: 24 },
  titleBlock: { paddingHorizontal: 8, gap: 4 },
  nameInput: { borderBottomWidth: 2, paddingVertical: 0, paddingHorizontal: 0 },
  flex: { flex: 1 },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    gap: 16,
  },
  quitHero: { paddingHorizontal: 8, gap: 4 },
  progress: { gap: 8, marginTop: 16, marginBottom: 16 },
  fullWidth: { width: "100%" },
  tonalButton: {
    height: 48,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  buttonLabel: { fontSize: 16 },
  stats: { flexDirection: "row", gap: 12 },
  tile: { flex: 1, borderRadius: radius.xl, padding: 20, gap: 4 },
  tabular: { fontVariant: ["tabular-nums"] },
  slipRow: { minHeight: 56 },
});
