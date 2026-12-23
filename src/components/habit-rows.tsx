import { CircularWavyProgressIndicator, LinearWavyProgressIndicator } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, size } from '@expo/ui/jetpack-compose/modifiers';
import { Pressable, StyleSheet, View } from 'react-native';

import { CheckButton } from '@/components/check-button';
import { ListRow } from '@/components/grouped-list';
import { Icon } from '@/components/icons';
import type { HabitWithStats } from '@/hooks/use-habits-with-stats';
import { formatElapsed, untilNextDay } from '@/lib/format';
import { buildProgress, quitProgress } from '@/lib/progress';
import { M3Host, M3Text, usePalette } from '@/theme/m3';

type BuildItem = Extract<HabitWithStats, { kind: 'build' }>;
type QuitItem = Extract<HabitWithStats, { kind: 'quit' }>;

export const plural = (n: number, word: string) => `${word}${n === 1 ? '' : 's'}`;

function Figure({ value, unit }: { value: string; unit: string }) {
  const c = usePalette();
  return (
    <View style={styles.figure}>
      <M3Text variant="headlineMedium" color={c.onSurface} style={styles.tabular}>
        {value}
      </M3Text>
      <M3Text variant="labelMedium" color={c.onSurfaceVariant}>
        {unit}
      </M3Text>
    </View>
  );
}

export function BuildRow({ item, onCheckIn, onOpen }: { item: BuildItem; onCheckIn: () => void | Promise<void>; onOpen: () => void }) {
  const { habit, stats } = item;
  const p = buildProgress(stats, habit.target);

  return (
    <ListRow
      onPress={onOpen}
      accessibilityLabel={`${habit.name}, ${stats.current} ${plural(stats.current, stats.unit)} in a row. ${p.message}. Next: ${p.label}. Open details`}
      leading={
        <CheckButton
          size={48}
          done={stats.doneToday}
          label={stats.doneToday ? `${habit.name}: checked in today. Tap to remove` : `Check in ${habit.name} for today`}
          onPress={onCheckIn}
        />
      }
      title={habit.name}
      supporting={p.message}
      below={<ProgressLine progress={p.progress} label={p.label} />}
      trailing={<Figure value={String(stats.current)} unit={plural(stats.current, stats.unit)} />}
    />
  );
}

export function QuitRow({ item, onOpen, onSlip }: { item: QuitItem; onOpen: () => void; onSlip: () => void }) {
  const c = usePalette();
  const { habit, stats } = item;
  const next = untilNextDay(stats.currentMs);
  const p = quitProgress(stats);

  return (
    <ListRow
      onPress={onOpen}
      accessibilityLabel={`${habit.name}, ${formatElapsed(stats.currentMs)} clean. ${p.message}. Next: ${p.label}. Open details`}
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
      supporting={p.message}
      wrapSupporting
      below={<ProgressLine progress={p.progress} label={p.label} />}
      trailing={
        <View style={styles.quitTrailing}>
          <Figure value={formatElapsed(stats.currentMs)} unit="clean" />
          <Pressable
            onPress={onSlip}
            accessibilityRole="button"
            accessibilityLabel={`Log a slip for ${habit.name}`}
            android_ripple={{ color: c.onSurface, borderless: true, radius: 24 }}
            hitSlop={4}
            style={styles.slip}>
            <Icon name="replay" size={20} color={c.onSurfaceVariant} />
          </Pressable>
        </View>
      }
    />
  );
}

/** A thin wavy line toward the next milestone, with the milestone at its end. */
function ProgressLine({ progress, label }: { progress: number; label: string }) {
  const c = usePalette();
  return (
    <View style={styles.progressLine} accessible={false}>
      <M3Host matchContents={{ vertical: true }} style={styles.flex}>
        <LinearWavyProgressIndicator
          progress={progress}
          color={c.primary}
          trackColor={c.surfaceContainerHighest}
          waveSpeed={0}
          modifiers={[fillMaxWidth()]}
        />
      </M3Host>
      <M3Text variant="labelSmall" color={c.onSurfaceVariant} style={styles.tabular}>
        {label}
      </M3Text>
    </View>
  );
}

const styles = StyleSheet.create({
  figure: { alignItems: 'flex-end' },
  tabular: { fontVariant: ['tabular-nums'] },
  ring: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  progressLine: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 6 },
  quitTrailing: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  slip: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
