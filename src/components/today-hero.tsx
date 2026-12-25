import { StyleSheet, View } from 'react-native';

import { ProgressRing } from '@/components/progress';
import type { HabitWithStats } from '@/hooks/use-habits-with-stats';
import { M3Text, radius, useIsDots, usePalette } from '@/theme/m3';

const RING = 112;
type BuildItem = Extract<HabitWithStats, { kind: 'build' }>;

/** The one bright element on the home screen: how today is going for daily habits. */
export function TodayHero({ items }: { items: HabitWithStats[] }) {
  const c = usePalette();
  const dots = useIsDots();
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
        <ProgressRing
          size={RING}
          dotCount={36}
          progress={done / daily.length}
          color={dots ? c.onPrimaryContainer : c.primary}
          // The Dot matrix card is the inverse of the page, so its track is a faint version of its own text colour.
          trackColor={dots ? `${c.onPrimaryContainer.slice(0, 7)}33` : c.surfaceContainerLowest}
        />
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
