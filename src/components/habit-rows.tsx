import { CircularWavyProgressIndicator } from "@expo/ui/jetpack-compose";
import { size } from "@expo/ui/jetpack-compose/modifiers";
import { StyleSheet, View } from "react-native";

import { CheckButton } from "@/components/check-button";
import { ListRow } from "@/components/grouped-list";
import type { HabitWithStats } from "@/hooks/use-habits-with-stats";
import { formatElapsed, untilNextDay } from "@/lib/format";
import { M3Host, M3Text, usePalette } from "@/theme/m3";

type BuildItem = Extract<HabitWithStats, { kind: "build" }>;
type QuitItem = Extract<HabitWithStats, { kind: "quit" }>;

export const plural = (n: number, word: string) =>
  `${word}${n === 1 ? "" : "s"}`;

function Figure({ value, unit }: { value: string; unit: string }) {
  const c = usePalette();
  return (
    <View style={styles.figure}>
      <M3Text
        variant="headlineMedium"
        color={c.onSurface}
        style={styles.tabular}
      >
        {value}
      </M3Text>
      <M3Text variant="labelMedium" color={c.onSurfaceVariant}>
        {unit}
      </M3Text>
    </View>
  );
}

export function BuildRow({
  item,
  onCheckIn,
  onOpen,
}: {
  item: BuildItem;
  onCheckIn: () => void | Promise<void>;
  onOpen: () => void;
}) {
  const { habit, stats } = item;
  const target = habit.target;
  const supporting =
    target.kind === "weekly"
      ? `${stats.thisWeekCount ?? 0} of ${target.timesPerWeek} this week · best ${stats.best}`
      : `Every day · best ${stats.best}`;

  return (
    <ListRow
      onPress={onOpen}
      accessibilityLabel={`${habit.name}, ${stats.current} ${plural(stats.current, stats.unit)} in a row. Open details`}
      leading={
        <CheckButton
          size={48}
          done={stats.doneToday}
          label={
            stats.doneToday
              ? `${habit.name}: checked in today`
              : `Check in ${habit.name} for today`
          }
          onPress={onCheckIn}
        />
      }
      title={habit.name}
      supporting={supporting}
      trailing={
        <Figure
          value={String(stats.current)}
          unit={plural(stats.current, stats.unit)}
        />
      }
    />
  );
}

export function QuitRow({
  item,
  onOpen,
}: {
  item: QuitItem;
  onOpen: () => void;
}) {
  const c = usePalette();
  const { habit, stats } = item;
  const next = untilNextDay(stats.currentMs);

  return (
    <ListRow
      onPress={onOpen}
      accessibilityLabel={`${habit.name}, ${formatElapsed(stats.currentMs)} clean. Open details`}
      leading={
        <View style={styles.ring} accessible={false}>
          <M3Host matchContents>
            <CircularWavyProgressIndicator
              progress={next.progress}
              color={c.primary}
              trackColor={c.surfaceContainerHighest}
              waveSpeed={0}
              modifiers={[size(48, 48)]}
            />
          </M3Host>
        </View>
      }
      title={habit.name}
      supporting={`Quit · best ${formatElapsed(stats.bestMs)}`}
      trailing={<Figure value={formatElapsed(stats.currentMs)} unit="clean" />}
    />
  );
}

const styles = StyleSheet.create({
  figure: { alignItems: "flex-end" },
  tabular: { fontVariant: ["tabular-nums"] },
  ring: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
});
