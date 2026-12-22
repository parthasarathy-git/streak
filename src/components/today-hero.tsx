import { CircularWavyProgressIndicator } from '@expo/ui/jetpack-compose';
import { size } from '@expo/ui/jetpack-compose/modifiers';
import { StyleSheet, View } from 'react-native';

import type { HabitWithStats } from '@/hooks/use-habits-with-stats';
import { M3Host, M3Text, radius, usePalette } from '@/theme/m3';

const RING = 112;
type BuildItem = Extract<HabitWithStats, { kind: 'build' }>;

/** The one bright element on the home screen: how today is going for daily habits. */
export function TodayHero({ items }: { items: HabitWithStats[] }) {
  const c = usePalette();
  const build = items.filter((i): i is BuildItem => i.kind === 'build');
  const daily = build.filter((i) => i.habit.target.kind === 'daily');
  if (daily.length === 0) return null;

  const done = daily.filter((i) => i.stats.doneToday).length;
  const left = daily.length - done;
  const longest = build.reduce<BuildItem | null>((best, i) => (!best || i.stats.current > best.stats.current ? i : best), null);

  return (
    <View
      style={[styles.card, { backgroundColor: c.primaryContainer }]}
      accessible
      accessibilityLabel={`${done} of ${daily.length} daily habits done today`}>
      <View style={styles.ring}>
        <M3Host matchContents>
          <CircularWavyProgressIndicator
            progress={done / daily.length}
            color={c.primary}
            trackColor={c.surfaceContainerLowest}
            waveSpeed={0}
            modifiers={[size(RING, RING)]}
          />
        </M3Host>
        <View style={styles.ringLabel} pointerEvents="none">
          <M3Text variant="headlineMedium" color={c.onPrimaryContainer} style={styles.tabular}>
            {`${done}/${daily.length}`}
          </M3Text>
        </View>
      </View>
      <View style={styles.text}>
        <M3Text variant="titleLarge" color={c.onPrimaryContainer}>
          {left === 0 ? 'All done today' : `${left} to go today`}
        </M3Text>
        {longest && longest.stats.current > 1 && (
          <M3Text variant="bodyMedium" color={c.onPrimaryContainer} style={styles.secondary}>
            {`Longest chain: ${longest.habit.name}, ${longest.stats.current} ${longest.stats.unit}s`}
          </M3Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: 24, flexDirection: 'row', alignItems: 'center', gap: 24 },
  ring: { width: RING, height: RING },
  ringLabel: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
  text: { flex: 1, gap: 4 },
  secondary: { opacity: 0.8 },
});
